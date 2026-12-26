import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionOptions, createPostgresStore } from '../server/postgres.js';

const url = 'postgres://postgres.example:example@aws-0-test.pooler.supabase.com:5432/postgres?sslmode=require';

test('Supabase uses a private schema and verifies TLS even with sslmode in the URL', () => {
  const { supabase, config } = connectionOptions(url);
  assert.ok(supabase);
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.ok(!config.connectionString.includes('sslmode'));
  assert.throws(() => connectionOptions('not-a-url'), /Invalid database URL/);
});

test('the response waits for a save and rejects stale writes and unavailable storage', async () => {
  let saved = { users: [], journeys: [] };
  let version = 1;
  let offline = false;
  class Pool {
    on() {}
    async query(sql, params) {
      assert.match(sql, /gamereco_private\.gamereco_store/);
      if (offline) throw new Error('unavailable');
      if (sql.startsWith('SELECT')) return { rows: [{ payload: structuredClone(saved), version }] };
      if (params[1] !== version) return { rows: [] };
      saved = JSON.parse(params[0]);
      version++;
      return { rows: [{ id: 'main' }] };
    }
  }

  const store = createPostgresStore(url, null, data => data, Pool);
  async function edit(title) {
    let reply;
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; },
      removeHeader() {},
      json() { return this.statusCode; },
    };
    await store.middleware({ path: '/journeys' }, res, () => {
      const data = store.read();
      data.journeys.push({title});
      store.write(data);
      reply = () => res.json({ok:true});
    });
    return reply;
  }
  const first = await edit('First');
  const stale = await edit('Stale');
  assert.deepEqual(saved.journeys, []);
  assert.equal(await first(), 200);
  assert.equal(await stale(), 409);
  const failed = await edit('Failed');
  offline = true;
  assert.equal(await failed(), 503);
  assert.deepEqual(saved.journeys, [{title:'First'}]);
});
