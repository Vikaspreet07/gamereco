import { computeGamerRank } from '../src/utils/gamerRank.js';
import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { readDb, writeDb, initDb, databaseRequest, SEED_JOURNEYS } from './db.js';
import { DEFAULT_SAGAS } from './sagas.js';
import { validateRealEmail, sendOtpEmail } from './mailer.js';
import {
  parseCookies,
  createRateLimiter,
  securityHeadersMiddleware,
  corsMiddleware,
  csrfProtection,
  isValidHttpUrl,
  clampString,
  generateTotpSecret,
  verifyTotpCode,
  logSecurityEvent,
  readRecentSecurityEvents,
} from './security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, '..', 'dist');

const app = express();
const PORT = process.env.PORT || 3001;
const IS_PROD =
  process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL || process.env.RENDER);

const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SESSION_IDLE_MS = 24 * 60 * 60 * 1000; // 24 hours

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(securityHeadersMiddleware(IS_PROD));
app.use(corsMiddleware());
app.use(express.json({ limit: '512kb' }));
app.use(csrfProtection);

// Endpoint-specific rate limiters
const authRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: process.env.NODE_ENV === 'test' ? 100 : 15,
  name: 'auth',
});
const aiRateLimit = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 30, name: 'ai' });
const apiRateLimit = createRateLimiter({ windowMs: 60 * 1000, maxRequests: 120, name: 'api' });

app.use('/api', apiRateLimit);
app.use('/api', (req, res, next) => {
  if (/^\/(?:games\/|sagas\/guide$|health$|auth\/csrf$)/.test(req.path)) return next();
  return databaseRequest(req, res, next);
});

// Curated offline fallback in case Steam API is unreachable
const FALLBACK_CATALOG = [
  {
    steamAppId: 3159330,
    title: "Assassin's Creed Shadows",
    coverImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/header.jpg',
    heroImage: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3159330/header.jpg',
    description:
      'Experience an intertwined story of Naoe, an adept shinobi Assassin, and Yasuke, a powerful samurai in feudal Japan.',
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
    description:
      'Choose your fate in Assassin’s Creed Odyssey. From outcast to living legend, embark on an odyssey in Ancient Greece.',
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

function isHttpsRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setSessionCookie(req, res, token) {
  const secure = isHttpsRequest(req);
  res.cookie('gamereco_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  });
}

function ensureCsrfCookie(req, res) {
  const cookies = parseCookies(req);
  const csrfToken = cookies.gamereco_csrf || crypto.randomBytes(24).toString('hex');
  res.cookie('gamereco_csrf', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  });
  return csrfToken;
}

function getAuthToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies.gamereco_session || null;
}

function createSessionRecord(user, mfaVerified = false) {
  const now = Date.now();
  return {
    userId: user.id,
    createdAt: now,
    lastActiveAt: now,
    expiresAt: now + SESSION_MAX_AGE_MS,
    mfaVerified,
  };
}

function getAuthContext(req) {
  const token = getAuthToken(req);
  if (!token) return null;
  const db = readDb();
  const rawSession = db.sessions[token];
  if (!rawSession) return null;

  // Support both legacy string sessions and structured expiring sessions
  const session =
    typeof rawSession === 'string'
      ? { userId: rawSession, createdAt: Date.now(), lastActiveAt: Date.now(), expiresAt: Date.now() + SESSION_MAX_AGE_MS, mfaVerified: false }
      : rawSession;

  const now = Date.now();
  if (now > session.expiresAt || now - session.lastActiveAt > SESSION_IDLE_MS) {
    delete db.sessions[token];
    writeDb(db);
    return null;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;

  // Refresh sliding idle timestamp if > 5 minutes old
  if (now - session.lastActiveAt > 5 * 60 * 1000) {
    db.sessions[token] = { ...session, lastActiveAt: now };
    writeDb(db);
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role || 'user',
      mfaEnabled: Boolean(user.mfaEnabled),
      token,
    },
    session,
  };
}

function getAuthUser(req) {
  return getAuthContext(req)?.user || null;
}

function requireAuth(req, res, next) {
  const ctx = getAuthContext(req);
  if (!ctx) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.auth = ctx;
  next();
}

function requireRole(role) {
  return function roleGuard(req, res, next) {
    const ctx = req.auth || getAuthContext(req);
    if (!ctx) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (ctx.user.role !== role) {
      logSecurityEvent('ACCESS_DENIED', { userId: ctx.user.id, requiredRole: role, path: req.path });
      return res.status(403).json({ error: 'Insufficient permissions.' });
    }
    if (role === 'admin' && (!ctx.user.mfaEnabled || !ctx.session.mfaVerified)) {
      logSecurityEvent('ADMIN_MFA_REQUIRED', { userId: ctx.user.id, path: req.path });
      return res.status(403).json({ error: 'Administrator actions require MFA verification.' });
    }
    req.auth = ctx;
    next();
  };
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'user',
    mfaEnabled: Boolean(user.mfaEnabled),
    characterName: user.characterName || '',
    outfitId: user.outfitId || '',
    createdAt: user.createdAt,
  };
}

// --- AUTH & SECURITY ROUTES ---

app.get('/api/auth/csrf', (req, res) => {
  const csrfToken = ensureCsrfCookie(req, res);
  res.json({ csrfToken });
});

app.post('/api/auth/signup', authRateLimit, async (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanName = clampString(name, 80);

  if (!cleanName || !password || String(password).length < 6 || String(password).length > 128) {
    return res.status(400).json({ error: 'Name, valid email, and password (minimum 6 characters) are required.' });
  }

  const emailCheck = await validateRealEmail(email);
  if (!emailCheck.valid) {
    return res.status(400).json({ error: emailCheck.reason });
  }
  const normalizedEmail = emailCheck.email;

  const db = readDb();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: cleanName,
    email: normalizedEmail,
    role: 'user',
    mfaEnabled: false,
    mfaSecret: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    passwordHash: bcrypt.hashSync(String(password), 12),
    createdAt: new Date().toISOString(),
  };

  const token = crypto.randomBytes(32).toString('hex');
  db.users.push(user);
  db.sessions[token] = createSessionRecord(user, false);
  writeDb(db);

  setSessionCookie(req, res, token);
  ensureCsrfCookie(req, res);
  logSecurityEvent('AUTH_SIGNUP', { userId: user.id, ip: req.ip });
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/signup/verify', authRateLimit, (req, res) => {
  const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();
  if (!normalizedEmail || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ error: 'Email and 6-digit OTP code are required.' });
  }

  const db = readDb();
  const pending = db.pendingOtps[normalizedEmail];
  if (!pending || Date.now() > pending.expiresAt) {
    delete db.pendingOtps[normalizedEmail];
    writeDb(db);
    return res.status(400).json({ error: 'OTP expired or not found. Please sign up again.' });
  }

  if (pending.attempts >= 5) {
    delete db.pendingOtps[normalizedEmail];
    writeDb(db);
    return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new code.' });
  }

  const providedHash = crypto.createHash('sha256').update(otp).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(pending.otpHash))) {
    db.pendingOtps[normalizedEmail].attempts += 1;
    writeDb(db);
    logSecurityEvent('AUTH_OTP_FAILED', { email: normalizedEmail, ip: req.ip });
    return res.status(400).json({ error: 'Invalid 6-digit OTP code.' });
  }

  if (db.users.some((u) => u.email === normalizedEmail)) {
    delete db.pendingOtps[normalizedEmail];
    writeDb(db);
    return res.status(400).json({ error: 'Invalid or expired OTP code.' });
  }

  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: pending.name,
    email: normalizedEmail,
    emailVerified: true,
    role: 'user',
    mfaEnabled: false,
    mfaSecret: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    passwordHash: pending.passwordHash,
    createdAt: new Date().toISOString(),
  };

  delete db.pendingOtps[normalizedEmail];
  const token = crypto.randomBytes(32).toString('hex');
  db.users.push(user);
  db.sessions[token] = createSessionRecord(user, false);
  writeDb(db);

  setSessionCookie(req, res, token);
  ensureCsrfCookie(req, res);
  logSecurityEvent('AUTH_SIGNUP_VERIFIED', { userId: user.id, ip: req.ip });
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/signup/resend', authRateLimit, async (req, res) => {
  const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
  const db = readDb();
  const pending = db.pendingOtps[normalizedEmail];
  if (!pending) {
    return res.status(400).json({ error: 'No pending verification found for this email.' });
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

  let mailResult;
  try {
    mailResult = await sendOtpEmail({ toEmail: normalizedEmail, name: pending.name, otpCode });
    if (!mailResult.sent) {
      return res.status(503).json({ error: mailResult.error });
    }
  } catch {
    return res.status(502).json({ error: 'Failed to resend verification email.' });
  }

  db.pendingOtps[normalizedEmail].otpHash = otpHash;
  db.pendingOtps[normalizedEmail].expiresAt = Date.now() + 10 * 60 * 1000;
  db.pendingOtps[normalizedEmail].attempts = 0;
  writeDb(db);

  res.json({
    ok: true,
    previewUrl: mailResult.previewUrl || undefined,
    message: mailResult.previewUrl
      ? `A new OTP email is ready — open the preview link below.`
      : `A new 6-digit OTP has been sent to ${normalizedEmail}.`,
  });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { email, password, mfaCode } = req.body || {};
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const db = readDb();
  const userIdx = db.users.findIndex((u) => u.email === normalizedEmail);
  const user = userIdx >= 0 ? db.users[userIdx] : null;

  if (user?.lockedUntil && Date.now() < user.lockedUntil) {
    logSecurityEvent('AUTH_LOCKED_ATTEMPT', { userId: user.id, ip: req.ip });
    return res.status(423).json({ error: 'Account temporarily locked due to failed attempts. Try again later.' });
  }

  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    if (user) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      db.users[userIdx].failedLoginAttempts = attempts;
      if (attempts >= 5) {
        db.users[userIdx].lockedUntil = Date.now() + 5 * 60 * 1000;
        logSecurityEvent('AUTH_ACCOUNT_LOCKED', { userId: user.id, ip: req.ip });
      }
      writeDb(db);
    }
    logSecurityEvent('AUTH_LOGIN_FAILED', { email: normalizedEmail, ip: req.ip });
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  // Enforce MFA if enabled
  let mfaVerified = false;
  if (user.mfaEnabled && user.mfaSecret) {
    if (!mfaCode) {
      return res.status(403).json({ error: 'MFA verification code required.', mfaRequired: true });
    }
    if (!verifyTotpCode(user.mfaSecret, mfaCode)) {
      logSecurityEvent('MFA_FAILED', { userId: user.id, ip: req.ip });
      return res.status(401).json({ error: 'Invalid MFA verification code.', mfaRequired: true });
    }
    mfaVerified = true;
  }

  db.users[userIdx].failedLoginAttempts = 0;
  db.users[userIdx].lockedUntil = null;
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = createSessionRecord(user, mfaVerified);
  writeDb(db);

  setSessionCookie(req, res, token);
  ensureCsrfCookie(req, res);
  logSecurityEvent('AUTH_LOGIN_SUCCESS', { userId: user.id, mfaVerified, ip: req.ip });
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getAuthToken(req);
  if (token) {
    const db = readDb();
    const userId = typeof db.sessions[token] === 'string' ? db.sessions[token] : db.sessions[token]?.userId;
    delete db.sessions[token];
    writeDb(db);
    if (userId) logSecurityEvent('AUTH_LOGOUT', { userId, ip: req.ip });
  }
  res.clearCookie('gamereco_session', { path: '/' });
  res.json({ ok: true });
});

app.post('/api/auth/logout-all', requireAuth, (req, res) => {
  const userId = req.auth.user.id;
  const db = readDb();
  for (const [tok, sess] of Object.entries(db.sessions)) {
    const sessUserId = typeof sess === 'string' ? sess : sess?.userId;
    if (sessUserId === userId) {
      delete db.sessions[tok];
    }
  }
  writeDb(db);
  res.clearCookie('gamereco_session', { path: '/' });
  logSecurityEvent('AUTH_LOGOUT_ALL', { userId, ip: req.ip });
  res.json({ ok: true });
});

app.get('/api/health/db', (req, res) => {
  res.json({
    storage: process.env.DATABASE_URL ? 'postgresql' : 'local-json',
    persistent: Boolean(process.env.DATABASE_URL) || !(process.env.RENDER || process.env.VERCEL),
  });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  ensureCsrfCookie(req, res);
  const db = readDb();
  const fullUser = db.users.find((u) => u.id === user.id) || user;
  res.json({
    user: sanitizeUser(fullUser),
  });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.auth.user.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });

  if (req.body?.characterName !== undefined) {
    db.users[idx].characterName = clampString(req.body.characterName, 24);
  }
  if (req.body?.outfitId !== undefined) {
    db.users[idx].outfitId = clampString(req.body.outfitId, 40);
  }
  writeDb(db);
  res.json({ user: sanitizeUser(db.users[idx]) });
});

// --- MFA (TOTP) ROUTES ---

app.post('/api/auth/mfa/setup', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.auth.user.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });

  const secret = generateTotpSecret();
  db.users[idx].mfaSecret = secret;
  writeDb(db);

  const label = encodeURIComponent(`gamereco:${db.users[idx].email}`);
  const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=gamereco`;
  logSecurityEvent('MFA_SETUP_INITIATED', { userId: req.auth.user.id, ip: req.ip });
  res.json({ secret, otpauthUrl });
});

app.post('/api/auth/mfa/enable', requireAuth, (req, res) => {
  const { code } = req.body || {};
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.auth.user.id);
  if (idx === -1 || !db.users[idx].mfaSecret) {
    return res.status(400).json({ error: 'Run MFA setup first.' });
  }
  if (!verifyTotpCode(db.users[idx].mfaSecret, code)) {
    logSecurityEvent('MFA_ENABLE_FAILED', { userId: req.auth.user.id, ip: req.ip });
    return res.status(400).json({ error: 'Invalid 6-digit verification code.' });
  }
  db.users[idx].mfaEnabled = true;
  if (db.sessions[req.auth.user.token] && typeof db.sessions[req.auth.user.token] === 'object') {
    db.sessions[req.auth.user.token].mfaVerified = true;
  }
  writeDb(db);
  logSecurityEvent('MFA_ENABLED', { userId: req.auth.user.id, ip: req.ip });
  res.json({ ok: true, mfaEnabled: true });
});

app.post('/api/auth/mfa/disable', requireAuth, (req, res) => {
  const { code } = req.body || {};
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.auth.user.id);
  if (idx === -1 || !db.users[idx].mfaEnabled) {
    return res.status(400).json({ error: 'MFA is not enabled.' });
  }
  if (!verifyTotpCode(db.users[idx].mfaSecret, code)) {
    return res.status(400).json({ error: 'Invalid 6-digit verification code.' });
  }
  db.users[idx].mfaEnabled = false;
  db.users[idx].mfaSecret = null;
  writeDb(db);
  logSecurityEvent('MFA_DISABLED', { userId: req.auth.user.id, ip: req.ip });
  res.json({ ok: true, mfaEnabled: false });
});

// --- PASSWORD RESET FLOW ---

app.post('/api/auth/password-reset/request', authRateLimit, (req, res) => {
  const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    db.resetTokens[tokenHash] = {
      userId: user.id,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    writeDb(db);
    logSecurityEvent('PASSWORD_RESET_REQUESTED', { userId: user.id, ip: req.ip });
  }
  // Always return generic response to prevent account enumeration
  res.json({ ok: true, message: 'If that email exists, a reset instruction has been issued.' });
});

app.post('/api/auth/password-reset/confirm', authRateLimit, (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || String(newPassword).length < 6 || String(newPassword).length > 128) {
    return res.status(400).json({ error: 'Valid reset token and password (6+ chars) are required.' });
  }
  const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const db = readDb();
  const record = db.resetTokens[tokenHash];
  if (!record || Date.now() > record.expiresAt) {
    return res.status(400).json({ error: 'Reset token is invalid or expired.' });
  }

  const userIdx = db.users.findIndex((u) => u.id === record.userId);
  if (userIdx === -1) {
    return res.status(400).json({ error: 'Reset token is invalid.' });
  }

  db.users[userIdx].passwordHash = bcrypt.hashSync(String(newPassword), 12);
  db.users[userIdx].failedLoginAttempts = 0;
  db.users[userIdx].lockedUntil = null;
  delete db.resetTokens[tokenHash];

  // Revoke all active sessions on password reset
  for (const [tok, sess] of Object.entries(db.sessions)) {
    const sessUserId = typeof sess === 'string' ? sess : sess?.userId;
    if (sessUserId === record.userId) delete db.sessions[tok];
  }
  writeDb(db);
  logSecurityEvent('PASSWORD_RESET_COMPLETED', { userId: record.userId, ip: req.ip });
  res.json({ ok: true });
});

// --- ADMIN SECURITY AUDIT ROUTE (RBAC + MFA REQUIRED) ---

app.get('/api/admin/security-events', requireAuth, requireRole('admin'), (req, res) => {
  const events = readRecentSecurityEvents(100);
  logSecurityEvent('ADMIN_ACTION', { userId: req.auth.user.id, action: 'view_security_events' });
  res.json({ events });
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
  const cleanId = String(appId || '').trim();
  if (!/^\d{1,10}$/.test(cleanId)) return null;

  const url = `https://store.steampowered.com/api/appdetails?appids=${cleanId}&l=english`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!resp.ok) return null;
  const json = await resp.json();
  const entry = json?.[cleanId];
  if (!entry?.success || !entry?.data) return null;
  const d = entry.data;
  const platforms = [];
  if (d.platforms?.windows) platforms.push('PC');
  if (d.platforms?.mac) platforms.push('Mac');
  if (d.platforms?.linux) platforms.push('Linux');

  return {
    steamAppId: Number(cleanId),
    title: d.name,
    coverImage: d.header_image || `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${cleanId}/header.jpg`,
    heroImage:
      d.screenshots?.[0]?.path_full ||
      d.background_raw ||
      d.header_image ||
      `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${cleanId}/header.jpg`,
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
  const q = clampString(req.query.q || '', 100);
  if (!q) {
    return res.json({ results: FALLBACK_CATALOG });
  }
  try {
    const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=US`;
    const resp = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
    if (!resp.ok) throw new Error('Steam search failed');
    const data = await resp.json();
    const items = (data.items || []).slice(0, 8);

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
  const appId = String(req.params.appId || '').trim();
  if (!/^\d{1,10}$/.test(appId)) {
    return res.status(400).json({ error: 'Invalid game appId.' });
  }
  try {
    const details = await fetchSteamAppDetails(appId);
    if (!details) return res.status(404).json({ error: 'Game details not found' });
    res.json({ game: details });
  } catch {
    res.status(502).json({ error: 'Failed to fetch game details' });
  }
});

// Only saved activities determine rank. Clients never submit an XP total.
app.post('/api/rank/sync', requireAuth, (req, res) => {
  const db = readDb();
  const player = db.users.find(u => u.id === req.auth.user.id);
  const journeys = db.journeys.filter(j => j.userId === player.id)
    .sort((a,b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const { current, completedCount, score } = computeGamerRank(journeys);
  const previous = player.rankSummary;
  if (previous?.xp !== score || previous.games !== completedCount || previous.rank !== current.rank) {
    player.rankSummary = { xp: score, games: completedCount, rank: current.rank };
    writeDb(db);
  }
  res.json({ userId: player.id, journeys, summary: player.rankSummary });
});

app.get('/api/leaderboard', requireAuth, (req, res) => {
  const db = readDb();
  const games = new Map();
  for (const game of db.journeys) {
    if (!games.has(game.userId)) games.set(game.userId, []);
    games.get(game.userId).push(game);
  }
  const rows = db.users.map((u, i) => {
    const { current, score, completedCount } = computeGamerRank(games.get(u.id));
    const me = req.auth.user.id === u.id;
    return { player: me ? 'You' : 'Player ' + (i + 1), me, xp: score, rank: current.rank, games: completedCount };
  }).sort((a,b) => b.xp - a.xp || b.games - a.games);
  const entries = rows.map((row, index) => ({ ...row, place: index + 1 }))
    .filter(row => row.place <= 10 || row.me);
  res.set('Cache-Control', 'private, no-store').json({ entries });
});

// --- JOURNEYS ROUTES ---

app.get('/api/journeys', (req, res) => {
  const user = getAuthUser(req);
  const db = readDb();
  if (!user) {
    return res.json({ journeys: SEED_JOURNEYS, isDemo: true });
  }
  const journeys = db.journeys
    .filter((j) => j.userId === user.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ journeys, isDemo: false });
});

// --- COMPLETE JOURNEY FOLDERS (SAGAS) ROUTES ---

function getUserSagasList(db, userId) {
  if (!userId) return DEFAULT_SAGAS;
  if (!db.userSagas[userId]) {
    db.userSagas[userId] = structuredClone(DEFAULT_SAGAS);
    writeDb(db);
  }
  return db.userSagas[userId];
}

app.get('/api/sagas', (req, res) => {
  const user = getAuthUser(req);
  const db = readDb();
  const sagas = getUserSagasList(db, user?.id || null);
  res.json({ sagas });
});

app.get('/api/sagas/guide', async (req, res) => {
  const q = clampString(req.query.q || '', 100);
  if (!q) {
    return res.json({ guide: DEFAULT_SAGAS[0], source: 'curated' });
  }
  const lower = q.toLowerCase();
  const matched = DEFAULT_SAGAS.find(
    (s) => s.title.toLowerCase().includes(lower) || s.steps.some((st) => st.title.toLowerCase().includes(lower))
  );
  if (matched) {
    return res.json({ guide: matched, source: 'curated' });
  }

  // Build a step-by-step starter guide from Steam Search results
  try {
    const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=US`;
    const resp = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
    if (resp.ok) {
      const data = await resp.json();
      const items = (data.items || []).slice(0, 8);
      if (items.length > 0) {
        const steps = items.map((item, idx) => ({
          order: idx + 1,
          title: item.name,
          hours: 20,
          steamAppId: item.id,
          completed: false,
        }));
        return res.json({
          guide: {
            id: `saga-search-${Date.now()}`,
            title: `${q} — Story Play Order`,
            subtitle: `Step-by-step starter guide generated from ${items.length} matching titles.`,
            howToStart: `Start with Step 1 (${items[0].name}) and work your way down the list, checking off each title as you finish.`,
            coverImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${items[0].id}/header.jpg`,
            steps,
          },
          source: 'steam',
        });
      }
    }
  } catch {
    // fallback below
  }

  return res.json({ guide: DEFAULT_SAGAS[0], source: 'curated' });
});

app.post('/api/sagas', requireAuth, (req, res) => {
  const user = req.auth.user;
  const body = req.body || {};
  const cleanTitle = clampString(body.title, 120);
  if (!cleanTitle || !Array.isArray(body.steps) || body.steps.length === 0) {
    return res.status(400).json({ error: 'Saga title and at least one game step are required.' });
  }
  if (!isValidHttpUrl(body.coverImage)) {
    return res.status(400).json({ error: 'Cover image must be a valid http(s) URL.' });
  }

  const db = readDb();
  const sagas = getUserSagasList(db, user.id);
  const newSaga = {
    id: `saga-${crypto.randomUUID()}`,
    title: cleanTitle,
    subtitle: clampString(body.subtitle, 220) || 'Custom complete story journey folder.',
    howToStart: clampString(body.howToStart, 350) || `Start with Step 1 and play in order.`,
    coverImage:
      clampString(body.coverImage, 600) ||
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    steps: body.steps.slice(0, 30).map((s, idx) => ({
      order: idx + 1,
      title: clampString(s.title, 120) || `Game ${idx + 1}`,
      hours: Math.min(500, Math.max(1, Number(s.hours) || 15)),
      steamAppId: Number.isFinite(Number(s.steamAppId)) ? Number(s.steamAppId) : null,
      completed: Boolean(s.completed),
    })),
  };

  sagas.unshift(newSaga);
  db.userSagas[user.id] = sagas;
  writeDb(db);
  res.status(201).json({ saga: newSaga });
});

app.patch('/api/sagas/:id/steps/:order', requireAuth, (req, res) => {
  const user = req.auth.user;
  const orderNum = Number(req.params.order);
  const db = readDb();
  const sagas = getUserSagasList(db, user.id);
  const saga = sagas.find((s) => s.id === req.params.id);
  if (!saga) return res.status(404).json({ error: 'Saga folder not found.' });

  const step = saga.steps.find((st) => st.order === orderNum);
  if (!step) return res.status(404).json({ error: 'Step not found.' });

  step.completed = typeof req.body?.completed === 'boolean' ? req.body.completed : !step.completed;
  db.userSagas[user.id] = sagas;
  writeDb(db);
  res.json({ saga });
});

app.post('/api/journeys', requireAuth, (req, res) => {
  const user = req.auth.user;
  const body = req.body || {};
  const cleanTitle = clampString(body.title, 140);
  if (!cleanTitle) {
    return res.status(400).json({ error: 'Game title is required.' });
  }
  if (!isValidHttpUrl(body.coverImage) || !isValidHttpUrl(body.heroImage)) {
    return res.status(400).json({ error: 'Cover and hero images must be valid http(s) URLs.' });
  }

  const now = new Date().toISOString();
  const status = ['playing', 'played', 'upcoming'].includes(body.status) ? body.status : 'upcoming';
  const coverImage = clampString(body.coverImage, 600);
  const heroImage = clampString(body.heroImage, 600) || coverImage;

  const journey = {
    id: `journey-${crypto.randomUUID()}`,
    userId: user.id,
    steamAppId: Number.isFinite(Number(body.steamAppId)) ? Number(body.steamAppId) : null,
    title: cleanTitle,
    status,
    coverImage,
    heroImage,
    description: clampString(body.description, 1000),
    personalNotes: clampString(body.personalNotes, 1000),
    platform: clampString(body.platform, 80) || 'PC',
    genre: clampString(body.genre, 80) || 'Action',
    developer: clampString(body.developer, 120),
    releaseDate: clampString(body.releaseDate, 40),
    hoursPlayed: Math.min(100000, Math.max(0, Number(body.hoursPlayed) || 0)),
    review: typeof body.review === 'string' ? clampString(body.review, 1500) : '',
    journeyFinished: status === 'played' && body.journeyFinished === true,
    progress: status === 'upcoming' ? 0 : Math.min(100, Math.max(0, Number(body.progress) || 0)),
    rating: Math.min(5, Math.max(0, Number(body.rating) || 0)),
    metacritic: Number.isFinite(Number(body.metacritic)) ? Number(body.metacritic) : null,
    logs: body.initialLog?.trim()
      ? [
          {
            id: `log-${crypto.randomUUID()}`,
            date: now.slice(0, 10),
            title: 'Journey Started',
            note: clampString(body.initialLog, 600),
            hoursAdded: Math.min(1000, Math.max(0, Number(body.hoursPlayed) || 0)),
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

app.patch('/api/journeys/:id', requireAuth, (req, res) => {
  const user = req.auth.user;
  const db = readDb();
  const idx = db.journeys.findIndex((j) => j.id === req.params.id && j.userId === user.id);
  if (idx === -1) return res.status(404).json({ error: 'Journey not found.' });

  if (
    (req.body.coverImage !== undefined && !isValidHttpUrl(req.body.coverImage)) ||
    (req.body.heroImage !== undefined && !isValidHttpUrl(req.body.heroImage))
  ) {
    return res.status(400).json({ error: 'Cover and hero images must be valid http(s) URLs.' });
  }

  const updated = { ...db.journeys[idx], updatedAt: new Date().toISOString() };
  if (req.body.status !== undefined && ['playing', 'played', 'upcoming'].includes(req.body.status)) {
    updated.status = req.body.status;
  }
  if (req.body.description !== undefined) updated.description = clampString(req.body.description, 1000);
  if (req.body.personalNotes !== undefined) updated.personalNotes = clampString(req.body.personalNotes, 1000);
  if (req.body.platform !== undefined) updated.platform = clampString(req.body.platform, 80);
  if (req.body.hoursPlayed !== undefined) {
    updated.hoursPlayed = Math.min(100000, Math.max(0, Number(req.body.hoursPlayed) || 0));
  }
  if (req.body.progress !== undefined) {
    updated.progress = Math.min(100, Math.max(0, Number(req.body.progress) || 0));
  }
  if (req.body.rating !== undefined) {
    updated.rating = Math.min(5, Math.max(0, Number(req.body.rating) || 0));
  }
  if (req.body.coverImage !== undefined) updated.coverImage = clampString(req.body.coverImage, 600);
  if (req.body.heroImage !== undefined) updated.heroImage = clampString(req.body.heroImage, 600);

  if (typeof req.body.review === 'string') updated.review = clampString(req.body.review, 1500);
  if (typeof req.body.journeyFinished === 'boolean') updated.journeyFinished = req.body.journeyFinished;
  if (updated.status !== 'played') updated.journeyFinished = false;
  if (updated.status === 'upcoming') updated.progress = 0;
  db.journeys[idx] = updated;
  writeDb(db);
  res.json({ journey: updated });
});

app.post('/api/journeys/:id/logs', requireAuth, (req, res) => {
  const user = req.auth.user;
  const { title, note, hoursAdded } = req.body || {};
  const cleanTitle = clampString(title, 140);
  const chapterCompleted = req.body?.chapterCompleted === true;
  if (chapterCompleted && !cleanTitle) {
    return res.status(400).json({ error: 'Enter a chapter name to record completion.' });
  }
  const cleanNote = clampString(note, 800);
  if (!cleanTitle && !cleanNote) {
    return res.status(400).json({ error: 'Log title or note is required.' });
  }

  const db = readDb();
  const idx = db.journeys.findIndex((j) => j.id === req.params.id && j.userId === user.id);
  if (idx === -1) return res.status(404).json({ error: 'Journey not found.' });

  const hours = Math.min(1000, Math.max(0, Number(hoursAdded) || 0));
  const logEntry = {
    id: `log-${crypto.randomUUID()}`,
    date: new Date().toISOString().slice(0, 10),
    title: cleanTitle || 'Session Update',
    chapterCompleted,
    note: cleanNote,
    hoursAdded: hours,
  };

  db.journeys[idx].logs = [logEntry, ...(db.journeys[idx].logs || [])];
  db.journeys[idx].hoursPlayed = (Number(db.journeys[idx].hoursPlayed) || 0) + hours;
  db.journeys[idx].updatedAt = new Date().toISOString();
  writeDb(db);
  res.status(201).json({ journey: db.journeys[idx], log: logEntry });
});

app.delete('/api/journeys/:id', requireAuth, (req, res) => {
  const user = req.auth.user;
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

app.post('/api/ai/chat', aiRateLimit, async (req, res) => {
  const prompt = clampString(req.body?.message || '', 500);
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

  const matchedInVault = journeys.find((j) => lower.includes(j.title.toLowerCase().split(' ')[0]) && j.title.length > 3);
  if (matchedInVault && (lower.includes('tip') || lower.includes('help') || lower.includes('how') || lower.includes('note'))) {
    return res.json({
      reply: `**${matchedInVault.title}** (${matchedInVault.status.toUpperCase()} · ${matchedInVault.hoursPlayed} hrs):\n\n• Focus on logging major story arcs & boss milestones in your **Journey Timeline** so you never lose track between sessions.\n• Current note: "${matchedInVault.personalNotes || 'No personal notes yet — open the game card to add your build or goal!'}"`,
      suggestions: [],
    });
  }

  const queryTerm = searchTrigger?.[1]?.replace(/[?.!]/g, '').trim() || prompt;
  if (queryTerm.length >= 2) {
    try {
      const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(queryTerm)}&l=english&cc=US`;
      const resp = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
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
      // fall through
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

// Global error handler — never leak stack traces or internal details
app.use((err, req, res, _next) => {
  logSecurityEvent('UNHANDLED_ERROR', { path: req.path, message: err?.message });
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  res.status(500).json({ error: 'An unexpected error occurred.' });
});

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  initDb()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`gamereco API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Database startup failed. Check the private schema, connection and TLS settings.', err?.code || '');
      process.exit(1);
    });
}

export default app;
