import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import app from '../server/index.js';
import { generateTotpCode } from '../server/security.js';
import { readDb, writeDb } from '../server/db.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  // Clean up synthetic test users/journeys created during test run
  const db = readDb();
  db.users = db.users.filter((u) => !u.email.endsWith('@sec-test.local'));
  const validUserIds = new Set(db.users.map((u) => u.id));
  db.journeys = db.journeys.filter((j) => validUserIds.has(j.userId));
  writeDb(db);

  await new Promise((resolve) => server.close(resolve));
});

test('Security headers and CSP are present and X-Powered-By is removed', async () => {
  const res = await fetch(`${baseUrl}/api/journeys`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
});

test('Input validation rejects invalid appId and javascript: image URLs', async () => {
  const badApp = await fetch(`${baseUrl}/api/games/details/not-a-number`);
  assert.equal(badApp.status, 400);

  const email = `val-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const signup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Val Tester', email, password: 'StrongPassword123!' }),
  });
  assert.equal(signup.status, 201);
  const { token, user } = await signup.json();
  assert.equal(user.passwordHash, undefined);

  const badUrl = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      title: 'XSS Test Game',
      coverImage: 'javascript:alert(1)',
    }),
  });
  assert.equal(badUrl.status, 400);
});

test('Cookie-based mutations enforce CSRF token validation', async () => {
  const email = `csrf-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const signup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'CSRF Tester', email, password: 'StrongPassword123!' }),
  });
  assert.equal(signup.status, 201);

  const setCookies = signup.headers.getSetCookie();
  const sessionCookie = setCookies.find((c) => c.startsWith('gamereco_session=')).split(';')[0];
  const csrfCookie = setCookies.find((c) => c.startsWith('gamereco_csrf=')).split(';')[0];
  const csrfValue = csrfCookie.split('=')[1];

  // Missing X-CSRF-Token should be blocked (403)
  const blocked = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${sessionCookie}; ${csrfCookie}`,
    },
    body: JSON.stringify({ title: 'No CSRF Game' }),
  });
  assert.equal(blocked.status, 403);

  // Valid X-CSRF-Token should succeed (201)
  const allowed = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${sessionCookie}; ${csrfCookie}`,
      'X-CSRF-Token': csrfValue,
    },
    body: JSON.stringify({ title: 'Valid CSRF Game' }),
  });
  assert.equal(allowed.status, 201);
});

test('Authorization prevents IDOR across user journeys and enforces RBAC on admin routes', async () => {
  const emailA = `usera-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const emailB = `userb-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;

  const resA = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'User A', email: emailA, password: 'StrongPassword123!' }),
  });
  const dataA = await resA.json();

  const resB = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'User B', email: emailB, password: 'StrongPassword123!' }),
  });
  const dataB = await resB.json();

  // User A creates a journey
  const created = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${dataA.token}`,
    },
    body: JSON.stringify({ title: 'User A Private Game' }),
  });
  assert.equal(created.status, 201);
  const { journey } = await created.json();

  // User B attempts to modify or delete User A's journey -> 404
  const patchB = await fetch(`${baseUrl}/api/journeys/${journey.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${dataB.token}`,
    },
    body: JSON.stringify({ title: 'Hijacked' }),
  });
  assert.equal(patchB.status, 404);

  const delB = await fetch(`${baseUrl}/api/journeys/${journey.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${dataB.token}` },
  });
  assert.equal(delB.status, 404);

  // Regular user cannot access admin security events -> 403
  const adminRes = await fetch(`${baseUrl}/api/admin/security-events`, {
    headers: { Authorization: `Bearer ${dataB.token}` },
  });
  assert.equal(adminRes.status, 403);
});

test('MFA TOTP setup, login enforcement, and logout-all session revocation work', async () => {
  const email = `mfa-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const signup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'MFA User', email, password: 'StrongPassword123!' }),
  });
  const { token } = await signup.json();

  // Setup MFA
  const setupRes = await fetch(`${baseUrl}/api/auth/mfa/setup`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(setupRes.status, 200);
  const { secret } = await setupRes.json();

  // Enable MFA using valid TOTP code
  const code = generateTotpCode(secret);
  const enableRes = await fetch(`${baseUrl}/api/auth/mfa/enable`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ code }),
  });
  assert.equal(enableRes.status, 200);

  // Login without MFA code must be rejected with 403 mfaRequired
  const noMfaLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!' }),
  });
  assert.equal(noMfaLogin.status, 403);
  const noMfaJson = await noMfaLogin.json();
  assert.equal(noMfaJson.mfaRequired, true);

  // Login with valid TOTP code succeeds
  const mfaLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!', mfaCode: generateTotpCode(secret) }),
  });
  assert.equal(mfaLogin.status, 200);
  const mfaLoginJson = await mfaLogin.json();

  // Logout-all revokes all active sessions
  const logoutAll = await fetch(`${baseUrl}/api/auth/logout-all`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${mfaLoginJson.token}` },
  });
  assert.equal(logoutAll.status, 200);

  const meAfter = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${mfaLoginJson.token}` },
  });
  assert.equal(meAfter.status, 401);
});
