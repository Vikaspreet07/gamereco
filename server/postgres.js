import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

export function connectionOptions(connectionString) {
  let url;
  try { url = new URL(connectionString); }
  catch { throw new Error('Invalid database URL.'); }
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.hostname) {
    throw new Error('A PostgreSQL connection string is required.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const supabase = /\.supabase\.(?:com|co)$/.test(url.hostname) || process.env.DATABASE_PROVIDER === 'supabase';
  // pg parses sslmode from the URL after the TLS options. Keep verification on.
  for (const param of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']) {
    url.searchParams.delete(param);
  }
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n');
  return {
    supabase,
    config: {
      connectionString: url.toString(),
      ssl: local && !supabase ? false : { rejectUnauthorized: true, ...(ca && { ca }) },
      max: 3,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 20000,
      query_timeout: 15000,
    },
  };
}

// Each request sees a fresh snapshot, even across multiple server instances.
// PostgreSQL's row version prevents overlapping edits from silently overwriting each other.
export function createPostgresStore(url, initial, normalize, Pool = pg.Pool) {
  const { config, supabase } = connectionOptions(url);
  const pool = new Pool(config);
  pool.on('error', () => console.error('Database connection interrupted.'));
  const table = supabase ? 'gamereco_private.gamereco_store' : 'public.gamereco_store';
  const context = new AsyncLocalStorage();
  let ready;

  async function initialize() {
    if (!supabase) {
      await pool.query('CREATE TABLE IF NOT EXISTS public.gamereco_store (id TEXT PRIMARY KEY, payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
      await pool.query("INSERT INTO public.gamereco_store (id,payload) VALUES ('main',$1::jsonb) ON CONFLICT (id) DO NOTHING", [JSON.stringify(initial())]);
    }
    // Supabase is provisioned separately with server/supabase.sql, never in public.
    const result = await pool.query("SELECT 1 FROM " + table + " WHERE id = 'main'");
    if (!result.rows.length) throw new Error('GameReco database is not initialized.');
  }

  function init() {
    ready ??= initialize().catch(error => { ready = undefined; throw error; });
    return ready;
  }

  function current() {
    const request = context.getStore();
    if (!request) throw new Error('Missing database request context.');
    return request;
  }

  async function flush() {
    const state = current();
    if (!state.dirty) return;
    const result = await pool.query(
      "UPDATE " + table + " SET payload=$1::jsonb, updated_at=now() WHERE id='main' AND xmin::text=$2 RETURNING id, xmin::text AS version",
      [JSON.stringify(state.db), state.version]
    );
    if (result.rows.length !== 1) throw Object.assign(new Error('Concurrent edit'), { conflict: true });
    state.version = result.rows[0].version;
    state.dirty = false;
  }

  async function middleware(req, res, next) {
    let row;
    try {
      await init();
      if (req.path === '/health/db') {
        await pool.query('SELECT 1 FROM ' + table + ' LIMIT 1');
        return next();
      }
      const result = await pool.query("SELECT payload, xmin::text AS version FROM " + table + " WHERE id = 'main'");
      row = result.rows[0];
      if (!Array.isArray(row?.payload?.users) || !Array.isArray(row.payload.journeys)) throw new Error('Invalid data');
    } catch {
      return res.status(503).json({ error: 'Database unavailable. Please try again.' });
    }
    const state = { db: normalize(row.payload), version: row.version, dirty: false };
    const send = res.json.bind(res);
    // Every API mutation finishes with res.json. Persist first, including
    // failed-attempt counters, and never acknowledge an unsuccessful write.
    res.json = async body => {
      if (!state.dirty || res.statusCode >= 500) return send(body);
      let status;
      try {
        await context.run(state, flush);
        return send(body);
      } catch (error) {
        status = error.conflict ? 409 : 503;
      }
      res.removeHeader('Set-Cookie');
      res.status(status);
      return send({ error: status === 409 ? 'Another change was saved first. Refresh and try again.' : 'Database save failed. Please try again.' });
    };
    context.run(state, next);
  }

  return {
    init, middleware, flush,
    read: () => current().db,
    write(db) { Object.assign(current(), { db, dirty: true }); },
    close: () => pool.end(),
  };
}
