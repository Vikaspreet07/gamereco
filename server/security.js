import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_DIR = process.env.VERCEL
  ? path.join('/tmp', 'gamereco-data')
  : path.join(__dirname, '..', 'data');
const SECURITY_LOG_PATH = path.join(LOG_DIR, 'security.log');

const REDACT_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'authorization',
  'cookie',
  'mfasecret',
  'secret',
  'resettoken',
]);

function redactObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACT_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object') {
      out[k] = redactObject(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Structured security event logger with automatic secret/token redaction.
 */
export function logSecurityEvent(eventType, details = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    event: eventType,
    ...redactObject(details),
  };
  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
    fs.appendFileSync(SECURITY_LOG_PATH, JSON.stringify(entry) + '\n', { encoding: 'utf-8', mode: 0o600 });
  } catch {
    // Do not crash request flow if log write fails
  }
}

export function readRecentSecurityEvents(limit = 50) {
  try {
    if (!fs.existsSync(SECURITY_LOG_PATH)) return [];
    const lines = fs.readFileSync(SECURITY_LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean);
    return lines
      .slice(-Math.min(200, Math.max(1, limit)))
      .reverse()
      .map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

/**
 * Parse cookies safely from Cookie header.
 */
export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      try {
        cookies[key] = decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        cookies[key] = part.slice(idx + 1).trim();
      }
    }
  }
  return cookies;
}

/**
 * Sliding-window IP rate limiter factory.
 */
export function createRateLimiter({ windowMs, maxRequests, name }) {
  const hits = new Map();
  return function rateLimiter(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    const limit = process.env.NODE_ENV === 'test' ? Math.max(maxRequests, 100) : maxRequests;
    if (recent.length >= limit) {
      logSecurityEvent('RATE_LIMIT_EXCEEDED', { limiter: name, ip, path: req.path });
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    recent.push(now);
    hits.set(ip, recent);
    // Periodic cleanup to prevent unbounded memory growth
    if (hits.size > 5000) {
      for (const [k, arr] of hits.entries()) {
        if (!arr.some((ts) => now - ts < windowMs)) hits.delete(k);
      }
    }
    next();
  };
}

/**
 * Security headers including Content-Security-Policy (CSP).
 */
export function securityHeadersMiddleware(isProd) {
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return function securityHeaders(req, res, next) {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}

/**
 * Restrictive CORS middleware using explicit allowlist.
 */
export function corsMiddleware() {
  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return function corsHandler(req, res, next) {
    const origin = req.headers.origin;
    if (!origin) return next();

    const hostOrigin = req.headers.host
      ? `${req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers.host}`
      : null;

    const isLocalDev = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    const allowed = origin === hostOrigin || isLocalDev || envOrigins.includes(origin);

    if (!allowed) {
      logSecurityEvent('CORS_BLOCKED', { origin, path: req.path });
      return res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  };
}

/**
 * Double-submit CSRF protection for cookie-authenticated state-changing requests.
 */
export function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  // Bearer token requests (non-cookie API clients) are exempt from CSRF
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return next();

  const cookies = parseCookies(req);
  // Only enforce CSRF when a session cookie is present (or on auth mutations if csrf cookie exists)
  if (!cookies.gamereco_session) return next();

  const csrfCookie = cookies.gamereco_csrf;
  const csrfHeader = req.headers['x-csrf-token'];
  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    logSecurityEvent('CSRF_REJECTED', { path: req.path, ip: req.ip });
    return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
  }
  next();
}

/**
 * Input validation helpers.
 */
export function isValidHttpUrl(value) {
  if (!value) return true; // optional empty URL
  try {
    const parsed = new URL(String(value).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function clampString(value, maxLen = 500) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, maxLen);
}

/**
 * Standard RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30s step) using Node built-in crypto.
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(bytes = 20) {
  const buf = crypto.randomBytes(bytes);
  let out = '';
  let bits = 0;
  let value = 0;
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function base32Decode(str) {
  const cleaned = String(str || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret, timeStepOffset = 0) {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + timeStepOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;
  return String(code).padStart(6, '0');
}

export function verifyTotpCode(secret, code) {
  const normalized = String(code || '').trim();
  if (!/^\d{6}$/.test(normalized)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secret, offset);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) {
      return true;
    }
  }
  return false;
}
