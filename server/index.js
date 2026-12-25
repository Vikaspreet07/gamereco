import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { readDb, writeDb, SEED_JOURNEYS } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, '..', 'dist');

const app = express();
const PORT = process.env.PORT || 3001;
const IS_PROD = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL || process.env.RENDER);

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(express.json({ limit: '1mb' }));

// Simple sliding-window rate limiter for auth routes (15 attempts / 15 min per IP)
const authAttempts = new Map();
function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (authAttempts.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 15) {
    return res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
  }
  recent.push(now);
  authAttempts.set(ip, recent);
  next();
}

// Curated offline fallback in case Steam API is unreachable
const FALLBACK_CATALOG = [
  {
    steamAppId: 3159330,
    title: "Assassin's Creed Shadows",
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/header.jpg',
    description: 'Experience an intertwined story of Naoe, an adept shinobi Assassin, and Yasuke, a powerful samurai in feudal Japan.',
    developer: 'Ubisoft Quebec',
    genre: 'Action Adventure',
    releaseDate: 'Mar 20, 2025',
    platform: 'PC / Console',
    metacritic: 81,
  },
  {
    steamAppId: 2208920,
    title: "Assassin's Creed Valhalla",
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    description: 'Become Eivor, a legendary Viking warrior on a quest for glory across England’s Dark Ages.',
    developer: 'Ubisoft Montreal',
    genre: 'Action RPG',
    releaseDate: 'Nov 10, 2020',
    platform: 'PC / Console',
    metacritic: 80,
  },
  {
    steamAppId: 812140,
    title: "Assassin's Creed Odyssey",
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/812140/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/812140/header.jpg',
    description: 'Choose your fate in Assassin’s Creed Odyssey. From outcast to living legend, embark on an odyssey in Ancient Greece.',
    developer: 'Ubisoft Quebec',
    genre: 'Action RPG',
    releaseDate: 'Oct 5, 2018',
    platform: 'PC / Console',
    metacritic: 83,
  },
  {
    steamAppId: 1245620,
    title: 'ELDEN RING',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
    description: 'Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring in the Lands Between.',
    developer: 'FromSoftware',
    genre: 'Action RPG',
    releaseDate: 'Feb 25, 2022',
    platform: 'PC / Console',
    metacritic: 96,
  },
  {
    steamAppId: 1091500,
    title: 'Cyberpunk 2077',
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg',
    description: 'An open-world, action-adventure RPG set in the megalopolis of Night City.',
    developer: 'CD PROJEKT RED',
    genre: 'RPG',
    releaseDate: 'Dec 10, 2020',
    platform: 'PC / Console',
    metacritic: 86,
  },
];

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  }
  return cookies;
}

function setSessionCookie(req, res, token) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('gamereco_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(isHttps),
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function getAuthToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies.gamereco_session || null;
}

function getAuthUser(req) {
  const token = getAuthToken(req);
  if (!token) return null;
  const db = readDb();
  const userId = db.sessions[token];
  if (!userId) return null;
  const user = db.users.find((u) => u.id === userId);
  return user ? { id: user.id, name: user.name, email: user.email, token } : null;
}

function sanitizeUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

// --- AUTH ROUTES ---

app.post('/api/auth/signup', authRateLimit, (req, res) => {
  const { name, email, password } = req.body || {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name?.trim() || !emailRegex.test(String(email || '').trim()) || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const db = readDb();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: bcrypt.hashSync(password, 10),
    createdAt: new Date().toISOString(),
  };
  const token = crypto.randomBytes(24).toString('hex');
  db.users.push(user);
  db.sessions[token] = user.id;
  writeDb(db);
  setSessionCookie(req, res, token);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { email, password } = req.body || {};
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = user.id;
  writeDb(db);
  setSessionCookie(req, res, token);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getAuthToken(req);
  if (token) {
    const db = readDb();
    delete db.sessions[token];
    writeDb(db);
  }
  res.clearCookie('gamereco_session', { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

// --- LIVE GAME SEARCH & DETAILS (Steam Store API + Fallback) ---

function stripHtml(html = '') {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchSteamAppDetails(appId) {
  const url = `https://store.steampowered.com/api/appdetails?appids=${appId}&l=english`;
  const resp = await fetch(url);
  if (!resp.ok) return null;
  const json = await resp.json();
  const entry = json?.[String(appId)];
  if (!entry?.success || !entry?.data) return null;
  const d = entry.data;
  const platforms = [];
  if (d.platforms?.windows) platforms.push('PC');
  if (d.platforms?.mac) platforms.push('Mac');
  if (d.platforms?.linux) platforms.push('Linux');

  return {
    steamAppId: Number(appId),
    title: d.name,
    coverImage: d.header_image || `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
    heroImage:
      d.screenshots?.[0]?.path_full ||
      d.background_raw ||
      d.header_image ||
      `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
    screenshots: (d.screenshots || []).slice(0, 4).map((s) => s.path_full),
    description: stripHtml(d.short_description || ''),
    developer: (d.developers || []).join(', ') || 'Unknown Studio',
    publisher: (d.publishers || []).join(', ') || '',
    genre: (d.genres || []).map((g) => g.description).slice(0, 2).join(' · ') || 'Action',
    releaseDate: d.release_date?.date || 'TBA',
    platform: platforms.length ? platforms.join(' / ') : 'Multiplatform',
    metacritic: d.metacritic?.score || null,
  };
}

app.get('/api/games/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.json({ results: FALLBACK_CATALOG });
  }
  try {
    const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=US`;
    const resp = await fetch(searchUrl);
    if (!resp.ok) throw new Error('Steam search failed');
    const data = await resp.json();
    const items = (data.items || []).slice(0, 8);

    // Enrich top 5 with full details in parallel so descriptions, genres, and original photos appear immediately
    const enriched = await Promise.all(
      items.map(async (item, idx) => {
        if (idx < 5) {
          try {
            const details = await fetchSteamAppDetails(item.id);
            if (details) return details;
          } catch {
            // fallback to basic item
          }
        }
        return {
          steamAppId: item.id,
          title: item.name,
          coverImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`,
          heroImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`,
          description: '',
          developer: 'Steam Catalog',
          genre: 'Game',
          releaseDate: '',
          platform: 'PC',
          metacritic: item.metascore ? Number(item.metascore) : null,
        };
      })
    );

    res.json({ results: enriched });
  } catch {
    const lower = q.toLowerCase();
    const filtered = FALLBACK_CATALOG.filter((g) => g.title.toLowerCase().includes(lower));
    res.json({ results: filtered.length ? filtered : FALLBACK_CATALOG });
  }
});

app.get('/api/games/details/:appId', async (req, res) => {
  const appId = req.params.appId;
  try {
    const details = await fetchSteamAppDetails(appId);
    if (!details) return res.status(404).json({ error: 'Game details not found' });
    res.json({ game: details });
  } catch {
    res.status(502).json({ error: 'Failed to fetch game details' });
  }
});

// --- JOURNEYS ROUTES ---

app.get('/api/journeys', (req, res) => {
  const user = getAuthUser(req);
  const db = readDb();
  if (!user) {
    // Showcase mode for unauthenticated visitors
    return res.json({ journeys: SEED_JOURNEYS, isDemo: true });
  }
  const journeys = db.journeys
    .filter((j) => j.userId === user.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ journeys, isDemo: false });
});

app.post('/api/journeys', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in or sign up to save your game journey.' });
  }
  const body = req.body || {};
  if (!body.title?.trim()) {
    return res.status(400).json({ error: 'Game title is required.' });
  }

  const now = new Date().toISOString();
  const status = ['playing', 'played', 'upcoming'].includes(body.status) ? body.status : 'upcoming';
  const journey = {
    id: `journey-${crypto.randomUUID()}`,
    userId: user.id,
    steamAppId: body.steamAppId || null,
    title: body.title.trim(),
    status,
    coverImage: body.coverImage || '',
    heroImage: body.heroImage || body.coverImage || '',
    description: body.description?.trim() || '',
    personalNotes: body.personalNotes?.trim() || '',
    platform: body.platform?.trim() || 'PC',
    genre: body.genre?.trim() || 'Action',
    developer: body.developer?.trim() || '',
    releaseDate: body.releaseDate?.trim() || '',
    hoursPlayed: Number(body.hoursPlayed) || 0,
    progress: status === 'played' ? 100 : Math.min(100, Math.max(0, Number(body.progress) || 0)),
    rating: Math.min(5, Math.max(0, Number(body.rating) || 0)),
    metacritic: body.metacritic ? Number(body.metacritic) : null,
    logs: body.initialLog?.trim()
      ? [
          {
            id: `log-${crypto.randomUUID()}`,
            date: now.slice(0, 10),
            title: 'Journey Started',
            note: body.initialLog.trim(),
            hoursAdded: Number(body.hoursPlayed) || 0,
          },
        ]
      : [],
    createdAt: now,
    updatedAt: now,
  };

  const db = readDb();
  db.journeys.unshift(journey);
  writeDb(db);
  res.status(201).json({ journey });
});

app.patch('/api/journeys/:id', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });

  const db = readDb();
  const idx = db.journeys.findIndex((j) => j.id === req.params.id && j.userId === user.id);
  if (idx === -1) return res.status(404).json({ error: 'Journey not found.' });

  const allowed = [
    'status',
    'description',
    'personalNotes',
    'platform',
    'hoursPlayed',
    'progress',
    'rating',
    'coverImage',
    'heroImage',
  ];
  const updated = { ...db.journeys[idx], updatedAt: new Date().toISOString() };
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updated[key] = req.body[key];
    }
  }
  if (updated.status === 'played' && req.body.progress === undefined) {
    updated.progress = 100;
  }
  db.journeys[idx] = updated;
  writeDb(db);
  res.json({ journey: updated });
});

app.post('/api/journeys/:id/logs', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });

  const { title, note, hoursAdded } = req.body || {};
  if (!title?.trim() && !note?.trim()) {
    return res.status(400).json({ error: 'Log title or note is required.' });
  }

  const db = readDb();
  const idx = db.journeys.findIndex((j) => j.id === req.params.id && j.userId === user.id);
  if (idx === -1) return res.status(404).json({ error: 'Journey not found.' });

  const hours = Math.max(0, Number(hoursAdded) || 0);
  const logEntry = {
    id: `log-${crypto.randomUUID()}`,
    date: new Date().toISOString().slice(0, 10),
    title: title?.trim() || 'Session Update',
    note: note?.trim() || '',
    hoursAdded: hours,
  };

  db.journeys[idx].logs = [logEntry, ...(db.journeys[idx].logs || [])];
  db.journeys[idx].hoursPlayed = (Number(db.journeys[idx].hoursPlayed) || 0) + hours;
  db.journeys[idx].updatedAt = new Date().toISOString();
  writeDb(db);
  res.status(201).json({ journey: db.journeys[idx], log: logEntry });
});

app.delete('/api/journeys/:id', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });

  const db = readDb();
  const before = db.journeys.length;
  db.journeys = db.journeys.filter((j) => !(j.id === req.params.id && j.userId === user.id));
  if (db.journeys.length === before) {
    return res.status(404).json({ error: 'Journey not found.' });
  }
  writeDb(db);
  res.json({ ok: true });
});

// --- AI ASSISTANT ROUTE ---

app.post('/api/ai/chat', async (req, res) => {
  const { message = '' } = req.body || {};
  const prompt = String(message).trim();
  if (!prompt) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const user = getAuthUser(req);
  const db = readDb();
  const journeys = user
    ? db.journeys.filter((j) => j.userId === user.id)
    : SEED_JOURNEYS;

  const playing = journeys.filter((j) => j.status === 'playing');
  const played = journeys.filter((j) => j.status === 'played');
  const upcoming = journeys.filter((j) => j.status === 'upcoming');
  const totalHours = journeys.reduce((s, j) => s + (Number(j.hoursPlayed) || 0), 0);
  const lower = prompt.toLowerCase();

  // Check if user is asking to find/search a game
  const searchTrigger = /(?:find|search|look up|add|recommend.*like|about|play)\s+(.+)/i.exec(prompt);
  if (lower.includes('summary') || lower.includes('stats') || lower.includes('vault') || lower.includes('progress')) {
    const activeLine = playing.length
      ? `You are currently playing **${playing.map((g) => `${g.title} (${g.progress}%)`).join(', ')}**.`
      : `You don't have an active game right now.`;
    return res.json({
      reply: `Here is your **gamereco** vault pulse:\n\n• **Total Games:** ${journeys.length} (${playing.length} Playing · ${played.length} Played · ${upcoming.length} Upcoming)\n• **Total Hours:** ${totalHours} hrs logged\n• ${activeLine}\n\nWant me to suggest what to play next or search for a new title?`,
      suggestions: [],
    });
  }

  if (lower.includes('what should i play') || lower.includes('next') || lower.includes('recommend')) {
    if (upcoming.length > 0) {
      const pick = upcoming[0];
      return res.json({
        reply: `Based on your Upcoming queue, **${pick.title}** (${pick.developer || pick.genre}) is ready for you! ${pick.description || ''}\n\nYou can also click **+ Add Journey** to search for a brand-new adventure.`,
        suggestions: [pick],
      });
    }
    return res.json({
      reply: `Your Upcoming queue is empty! Tell me a genre or title (e.g. *"Find Assassin's Creed"* or *"Find Cyberpunk"*), and I'll pull its original cover art and details for you.`,
      suggestions: FALLBACK_CATALOG.slice(0, 2),
    });
  }

  // Check if prompt mentions a game already in the user's vault
  const matchedInVault = journeys.find((j) => lower.includes(j.title.toLowerCase().split(' ')[0]) && j.title.length > 3);
  if (matchedInVault && (lower.includes('tip') || lower.includes('help') || lower.includes('how') || lower.includes('note'))) {
    return res.json({
      reply: `**${matchedInVault.title}** (${matchedInVault.status.toUpperCase()} · ${matchedInVault.hoursPlayed} hrs):\n\n• Focus on logging major story arcs & boss milestones in your **Journey Timeline** so you never lose track between sessions.\n• Current note: "${matchedInVault.personalNotes || 'No personal notes yet — open the game card to add your build or goal!'}"`,
      suggestions: [],
    });
  }

  // Otherwise, try live Steam search if they named a game or asked to find something
  const queryTerm = searchTrigger?.[1]?.replace(/[?.!]/g, '').trim() || prompt;
  if (queryTerm.length >= 2) {
    try {
      const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(queryTerm)}&l=english&cc=US`;
      const resp = await fetch(searchUrl);
      if (resp.ok) {
        const data = await resp.json();
        const items = (data.items || []).slice(0, 3);
        if (items.length > 0) {
          const suggestions = items.map((item) => ({
            steamAppId: item.id,
            title: item.name,
            coverImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`,
            heroImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`,
            genre: 'Steam Catalog',
            metacritic: item.metascore ? Number(item.metascore) : null,
          }));
          return res.json({
            reply: `I found **${suggestions.length}** matching titles for *"${queryTerm}"* with original cover art. Click **+ Quick Add** on any card below to add it to your **gamereco** vault:`,
            suggestions,
          });
        }
      }
    } catch {
      // fall through to general assistant reply
    }
  }

  return res.json({
    reply: `I'm your **gamereco AI Assistant**! I can:\n• **Summarize your vault** (*"Summarize my vault"*)\n• **Pick your next game** (*"What should I play next?"*)\n• **Search any game** (*"Find Assassin's Creed"* or *"Search Elden Ring"*) and pull its original photo!`,
    suggestions: [],
  });
});

app.use(express.static(DIST_DIR));

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`gamereco API running on http://localhost:${PORT}`);
  });
}

export default app;
