import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { readDb, writeDb, flushDb } from './db.js';
import { validateRealEmail, mailConfigured, sendOtpEmail } from './mailer.js';
import { clampString, logSecurityEvent } from './security.js';

const TTL = 10 * 60_000;
const COOLDOWN = 60_000;
const MAX_ATTEMPTS = 5;
// Only an explicit server setting can pause signup verification.
const signupRequiresCode = () => process.env.SIGNUP_EMAIL_VERIFICATION !== 'paused';
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const address = body => String(body?.email || '').trim().toLowerCase();
const validPassword = p => typeof p === 'string' && p.length >= 6 && p.length <= 128 && Buffer.byteLength(p) <= 72;
const invalid = res => res.status(400).json({ error: 'Invalid or expired code. Use the latest code or start again.' });
const unavailable = res => res.status(503).json({ error: 'Email delivery is unavailable. Please try again later.' });

function challenge(response, challengeId) {
  return response.status(202).json({ challengeId, expiresIn: TTL / 1000, resendAfter: COOLDOWN / 1000 });
}

async function issue(res, db, purpose, email, details) {
  const collection = purpose === 'signup' ? db.pendingOtps : db.resetTokens;
  const previous = collection[email];
  const now = Date.now();
  const challengeId = crypto.randomBytes(32).toString('base64url');
  const remaining = (previous?.sentAt || 0) + COOLDOWN - now;
  if (remaining > 0) {
    const retryAfter = Math.ceil(remaining / 1000);
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Wait ' + retryAfter + ' seconds before requesting a new code.', retryAfter });
  }
  const otpCode = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const record = {
    ...details, idHash: digest(challengeId),
    // The random browser challenge is never stored alongside the code verifier.
    verifier: bcrypt.hashSync(challengeId + '.' + otpCode, 10),
    expiresAt: now + TTL, sentAt: now, attempts: 0,
  };
  collection[email] = record;
  writeDb(db);
  try {
    await flushDb();
  } catch (err) {
    return res.status(err.conflict ? 409 : 503).json({ error: 'Could not register a code. Please retry.' });
  }

  // Unknown accounts receive the same reset response, including the cooldown.
  if (purpose === 'signup' || details.userId) {
    try {
      await sendOtpEmail({ toEmail: email, otpCode, purpose });
    } catch {
      logSecurityEvent('EMAIL_DELIVERY_FAILED', { purpose });
      if (purpose === 'signup') return unavailable(res);
    }
  }
  return challenge(res, challengeId);
}

function consume(req, res, db, purpose) {
  const email = address(req.body);
  const { otp, challengeId } = req.body || {};
  const records = purpose === 'signup' ? db.pendingOtps : db.resetTokens;
  const record = Object.hasOwn(records, email) ? records[email] : null;
  if (typeof challengeId !== 'string' || challengeId.length !== 43 || !record ||
      record.idHash !== digest(challengeId) || record.expiresAt <= Date.now() ||
      record.attempts >= MAX_ATTEMPTS || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
    invalid(res);
    return null;
  }
  if (!bcrypt.compareSync(challengeId + '.' + otp, record.verifier)) {
    record.attempts++;
    writeDb(db);
    if (record.attempts >= MAX_ATTEMPTS) {
      res.status(429).json({ error: 'Too many incorrect codes. Request a new code.' });
    } else invalid(res);
    return null;
  }
  delete records[email];
  return record;
}

export function registerEmailOtp(app, { authRateLimit, completeSignup }) {
  app.get('/api/auth/email-status', (req, res) => {
    res.json({ configured: mailConfigured(), verificationRequired: signupRequiresCode() });
  });

  app.post('/api/auth/signup', authRateLimit, async (req, res) => {
    const { name, password, email } = req.body || {};
    const cleanName = clampString(name, 80);
    if (!cleanName || !validPassword(password)) {
      return res.status(400).json({ error: 'Enter a name and a password of at least 6 characters (up to 72 bytes).' });
    }
    const check = await validateRealEmail(email);
    if (!check.valid) return res.status(400).json({ error: check.reason });
    const requireCode = signupRequiresCode();
    if (requireCode && !mailConfigured()) return unavailable(res);
    const db = readDb();
    if (db.users.some(user => user.email === check.email)) {
      return res.status(409).json({ error: 'Account already registered. Try signing in or resetting your password.' });
    }
    const details = { name: cleanName, passwordHash: bcrypt.hashSync(password, 12) };
    if (requireCode) return issue(res, db, 'signup', check.email, details);
    delete db.pendingOtps[check.email];
    return completeSignup(req, res, db, check.email, details, false);
  });

  app.post('/api/auth/signup/resend', authRateLimit, async (req, res) => {
    const email = address(req.body);
    const db = readDb();
    const record = db.pendingOtps[email];
    const id = req.body?.challengeId;
    if (typeof id !== 'string' || id.length !== 43 || record?.idHash !== digest(id) || record.expiresAt <= Date.now()) {
      return invalid(res);
    }
    if (!mailConfigured()) return unavailable(res);
    return issue(res, db, 'signup', email, { name: record.name, passwordHash: record.passwordHash });
  });

  app.post('/api/auth/signup/verify', authRateLimit, (req, res) => {
    const db = readDb();
    const email = address(req.body);
    const record = consume(req, res, db, 'signup');
    if (!record) return;
    if (db.users.some(u => u.email === email)) return invalid(res);
    return completeSignup(req, res, db, email, record, true);
  });

  app.post('/api/auth/password-reset/request', authRateLimit, async (req, res) => {
    const email = address(req.body);
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (!mailConfigured()) return unavailable(res);
    const db = readDb();
    const user = db.users.find(u => u.email === email);
    return issue(res, db, 'reset', email, { userId: user?.id || null });
  });

  app.post('/api/auth/password-reset/confirm', authRateLimit, (req, res) => {
    const { newPassword } = req.body || {};
    if (!validPassword(newPassword)) {
      return res.status(400).json({ error: 'Use at least 6 characters and at most 72 bytes for your password.' });
    }
    const db = readDb();
    const record = consume(req, res, db, 'reset');
    if (!record) return;
    const user = db.users.find(u => u.id === record.userId && u.email === address(req.body));
    if (!user) return invalid(res);
    user.passwordHash = bcrypt.hashSync(newPassword, 12);
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.emailVerifiedAt ||= new Date().toISOString();
    for (const [token, session] of Object.entries(db.sessions)) {
      if ((typeof session === 'string' ? session : session.userId) === user.id) delete db.sessions[token];
    }
    delete db.pendingOtps[user.email];
    writeDb(db);
    logSecurityEvent('PASSWORD_RESET_COMPLETED', { userId: user.id, ip: req.ip });
    return res.json({ ok: true });
  });
}
