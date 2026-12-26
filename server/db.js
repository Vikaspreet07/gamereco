import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'gamereco-data')
  : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const SEED_JOURNEYS = [
  {
    id: 'seed-ac-valhalla',
    userId: 'demo-user',
    steamAppId: 2208920,
    title: "Assassin's Creed Valhalla",
    status: 'playing',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/ss_103481084a59b34837113daf27c04679caf743f3.1920x1080.jpg',
    description:
      'Become Eivor, a legendary Viking warrior raised on tales of battle and glory. Explore England’s Dark Ages as you raid enemies, grow your settlement, and build political power.',
    personalNotes: 'Currently exploring East Anglia and upgrading Ravensthorpe to level 4.',
    platform: 'PC / Steam',
    genre: 'Action RPG',
    developer: 'Ubisoft Montreal',
    releaseDate: 'Nov 10, 2020',
    hoursPlayed: 46,
    progress: 64,
    rating: 4.5,
    metacritic: 80,
    logs: [
      {
        id: 'log-1',
        date: '2026-12-20',
        title: 'Reached Ravensthorpe Level 4',
        note: 'Completed the Lunden arc and forged a new alliance. Dual-wielding axes feels unstoppable.',
        hoursAdded: 5,
      },
      {
        id: 'log-2',
        date: '2026-12-14',
        title: 'Arrived in England',
        note: 'Left Norway behind after defeating Kjotve. The autumn lighting across the rivers is unreal.',
        hoursAdded: 8,
      },
    ],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-20T18:30:00.000Z',
  },
  {
    id: 'seed-elden-ring',
    userId: 'demo-user',
    steamAppId: 1245620,
    title: 'ELDEN RING',
    status: 'played',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_943bf6fe62352757d9070c1d33e50b92fe8539f1.1920x1080.jpg',
    description:
      'Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.',
    personalNotes: 'Finished main story + Shadow of the Erdtree. Dex/Faith katana build.',
    platform: 'PC / Steam',
    genre: 'Action RPG',
    developer: 'FromSoftware',
    releaseDate: 'Feb 25, 2022',
    hoursPlayed: 118,
    progress: 100,
    rating: 5,
    metacritic: 96,
    logs: [
      {
        id: 'log-3',
        date: '2026-11-28',
        title: 'Became Elden Lord',
        note: 'Finally defeated Radagon and the Elden Beast after 118 hours of exploration.',
        hoursAdded: 4,
      },
    ],
    createdAt: '2026-10-05T10:00:00.000Z',
    updatedAt: '2026-11-28T22:00:00.000Z',
  },
  {
    id: 'seed-ac-shadows',
    userId: 'demo-user',
    steamAppId: 3159330,
    title: "Assassin's Creed Shadows",
    status: 'upcoming',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/7257f31bb96b01f5b596ae5e0fa714319e43d64a/ss_7257f31bb96b01f5b596ae5e0fa714319e43d64a.1920x1080.jpg',
    description:
      'Experience an intertwined story of Naoe, an adept shinobi Assassin from Iga Province, and Yasuke, the powerful African samurai of historical legend, set in feudal Japan.',
    personalNotes: 'Queued next after finishing Valhalla! Excited for stealth-focused Naoe gameplay.',
    platform: 'PC / PS5',
    genre: 'Action Adventure',
    developer: 'Ubisoft Quebec',
    releaseDate: 'Mar 20, 2025',
    hoursPlayed: 0,
    progress: 0,
    rating: 0,
    metacritic: 81,
    logs: [],
    createdAt: '2026-12-18T12:00:00.000Z',
    updatedAt: '2026-12-18T12:00:00.000Z',
  },
  {
    id: 'seed-rdr2',
    userId: 'demo-user',
    steamAppId: 1174180,
    title: 'Red Dead Redemption 2',
    status: 'played',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/ss_66b553f4c209476d3e4ce25fa4714002cc914c4f.1920x1080.jpg',
    description:
      'America, 1899. Arthur Morgan and the Van der Linde gang are outlaws on the run, forced to rob, steal, and fight their way across the rugged heartland to survive.',
    personalNotes: 'Unforgettable narrative. Spent 20 hours just hunting and riding in Saint Denis.',
    platform: 'PC / Steam',
    genre: 'Open World',
    developer: 'Rockstar Games',
    releaseDate: 'Dec 5, 2019',
    hoursPlayed: 94,
    progress: 100,
    rating: 5,
    metacritic: 93,
    logs: [
      {
        id: 'log-4',
        date: '2026-09-19',
        title: 'Epilogue Complete',
        note: 'One of the greatest endings in gaming history.',
        hoursAdded: 6,
      },
    ],
    createdAt: '2026-08-10T10:00:00.000Z',
    updatedAt: '2026-09-19T20:00:00.000Z',
  },
];

function createInitialDb() {
  return {
    users: [],
    sessions: {},
    pendingOtps: {},
    resetTokens: {},
    journeys: [],
    userSagas: {},
  };
}

function normalizeDb(parsed) {
  if (!parsed || typeof parsed !== 'object') return createInitialDb();
  if (!Array.isArray(parsed.users)) parsed.users = [];
  if (!parsed.sessions) parsed.sessions = {};
  if (!parsed.pendingOtps) parsed.pendingOtps = {};
  if (!parsed.resetTokens) parsed.resetTokens = {};
  if (!Array.isArray(parsed.journeys)) parsed.journeys = [];
  if (!parsed.userSagas) parsed.userSagas = {};
  parsed.users = parsed.users.filter((u) => u.id !== 'demo-user' && u.email !== 'demo@gamereco.app');
  return parsed;
}

function pruneExpiredRecords(db) {
  const now = Date.now();
  if (db.pendingOtps) {
    for (const [email, rec] of Object.entries(db.pendingOtps)) {
      if (!rec || now > rec.expiresAt) delete db.pendingOtps[email];
    }
  }
  if (db.resetTokens) {
    for (const [tok, rec] of Object.entries(db.resetTokens)) {
      if (!rec || now > rec.expiresAt) delete db.resetTokens[tok];
    }
  }
  if (db.sessions) {
    for (const [tok, sess] of Object.entries(db.sessions)) {
      if (sess && typeof sess === 'object' && now > sess.expiresAt) {
        delete db.sessions[tok];
      }
    }
  }
}

// --- PostgreSQL Persistent Storage (when DATABASE_URL is configured) ---
let pgPool = null;
let memoryStore = null;
let initPromise = null;

function getPgPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pgPool) {
    const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
    pgPool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pgPool;
}

export async function initDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const pool = getPgPool();
    if (!pool) return;
    await pool.query(`
      CREATE TABLE IF NOT EXISTS gamereco_store (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const res = await pool.query('SELECT payload FROM gamereco_store WHERE id = $1', ['main']);
    if (res.rows.length > 0 && res.rows[0].payload) {
      memoryStore = normalizeDb(res.rows[0].payload);
    } else {
      memoryStore = createInitialDb();
      await pool.query(
        'INSERT INTO gamereco_store (id, payload) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()',
        ['main', JSON.stringify(memoryStore)]
      );
    }
    console.log('gamereco connected to PostgreSQL persistent database');
  })();
  return initPromise;
}

export function readDb() {
  if (process.env.DATABASE_URL) {
    if (!memoryStore) {
      memoryStore = createInitialDb();
    }
    return memoryStore;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    writeDb(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return normalizeDb(JSON.parse(raw));
}

let pendingPgWrite = Promise.resolve();

export function writeDb(db) {
  pruneExpiredRecords(db);

  if (process.env.DATABASE_URL) {
    memoryStore = db;
    const pool = getPgPool();
    if (pool) {
      const snapshot = JSON.stringify(db);
      pendingPgWrite = pendingPgWrite
        .then(() =>
          pool.query(
            'INSERT INTO gamereco_store (id, payload) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()',
            ['main', snapshot]
          )
        )
        .catch((err) => {
          console.error('PostgreSQL write error:', err?.message);
        });
    }
    return;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, DB_PATH);
}

export { SEED_JOURNEYS };
