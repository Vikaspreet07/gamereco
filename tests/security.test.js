import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
// Static imports run before module code. Set test mode before loading the
// app, so it never opens a second listener or connects to a configured database.
process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
const { default: app } = await import('../server/index.js');
const { generateTotpCode } = await import('../server/security.js');
const { readDb, writeDb } = await import('../server/db.js');

let server;
let baseUrl;

/**
 * Helper to create a test user via direct signup (real-email validation + 6+ char password).
 */
async function createVerifiedUser({ name, email, password = 'StrongPassword123!' }) {
  const signup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  assert.equal(signup.status, 201);
  const data = await signup.json();
  return { ...data, setCookies: signup.headers.getSetCookie() };
}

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

test('Signup rejects fake/disposable emails and passwords shorter than 6 characters', async () => {
  const fakeEmailRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Fake User',
      email: 'fake@example.com',
      password: 'StrongPassword123!',
    }),
  });
  assert.equal(fakeEmailRes.status, 400);

  const shortPassRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Short Pass',
      email: `short-${crypto.randomUUID().slice(0, 8)}@sec-test.local`,
      password: '12345',
    }),
  });
  assert.equal(shortPassRes.status, 400);

  // Already-registered email returns 409 Conflict
  const existingEmail = `enum-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  await createVerifiedUser({ name: 'Existing User', email: existingEmail });
  const enumRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Probe User',
      email: existingEmail,
      password: 'StrongPassword123!',
    }),
  });
  assert.equal(enumRes.status, 409);
});

test('Input validation rejects invalid appId and javascript: image URLs', async () => {
  const badApp = await fetch(`${baseUrl}/api/games/details/not-a-number`);
  assert.equal(badApp.status, 400);

  const email = `val-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const { token, user } = await createVerifiedUser({ name: 'Val Tester', email });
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
  const { setCookies } = await createVerifiedUser({ name: 'CSRF Tester', email });

  const sessionCookie = setCookies.find((c) => c.startsWith('gamereco_session=')).split(';')[0];
  const csrfCookie = setCookies.find((c) => c.startsWith('gamereco_csrf=')).split(';')[0];
  const csrfValue = csrfCookie.split('=')[1];

  const blocked = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${sessionCookie}; ${csrfCookie}`,
    },
    body: JSON.stringify({ title: 'No CSRF Game' }),
  });
  assert.equal(blocked.status, 403);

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

  const dataA = await createVerifiedUser({ name: 'User A', email: emailA });
  const dataB = await createVerifiedUser({ name: 'User B', email: emailB });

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

  const adminRes = await fetch(`${baseUrl}/api/admin/security-events`, {
    headers: { Authorization: `Bearer ${dataB.token}` },
  });
  assert.equal(adminRes.status, 403);
});

test('MFA TOTP setup, login enforcement, and logout-all session revocation work', async () => {
  const email = `mfa-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const { token } = await createVerifiedUser({ name: 'MFA User', email });

  const setupRes = await fetch(`${baseUrl}/api/auth/mfa/setup`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(setupRes.status, 200);
  const { secret } = await setupRes.json();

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

  const noMfaLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!' }),
  });
  assert.equal(noMfaLogin.status, 403);
  const noMfaJson = await noMfaLogin.json();
  assert.equal(noMfaJson.mfaRequired, true);

  const mfaLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!', mfaCode: generateTotpCode(secret) }),
  });
  assert.equal(mfaLogin.status, 200);
  const mfaLoginJson = await mfaLogin.json();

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

test('User library and profile persist across logout and re-login', async () => {
  const email = `lib-${crypto.randomUUID().slice(0, 8)}@sec-test.local`;
  const { token } = await createVerifiedUser({ name: 'Library Tester', email });

  // Add a game to user library
  const addRes = await fetch(`${baseUrl}/api/journeys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      title: "Assassin's Creed Valhalla",
      status: 'playing',
      hoursPlayed: 25,
    }),
  });
  assert.equal(addRes.status, 201);

  // Logout
  await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  // Re-login with email & password
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!' }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();

  // Fetch user's library after login
  const libRes = await fetch(`${baseUrl}/api/journeys`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(libRes.status, 200);
  const libData = await libRes.json();
  assert.equal(libData.isDemo, false);
  assert.equal(libData.journeys.length, 1);
  assert.equal(libData.journeys[0].title, "Assassin's Creed Valhalla");
});
