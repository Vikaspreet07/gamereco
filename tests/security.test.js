import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
// Static imports run before module code. Set test mode before loading the
// app, so it never opens a second listener or connects to a configured database.
process.env.NODE_ENV = 'test';
delete process.env.SIGNUP_EMAIL_VERIFICATION;
delete process.env.DATABASE_URL;
const { installMailbox } = await import('./testMailbox.js');
const mailbox = installMailbox();
const { default: app } = await import('../server/index.js');
const { generateTotpCode } = await import('../server/security.js');
const { readDb, writeDb } = await import('../server/db.js');

let server;
let baseUrl;

function post(path, body) {
  return fetch(baseUrl + '/api/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}

async function createVerifiedUser({ name, email, password = 'StrongPassword123!' }) {
  const signup = await post('signup', { name, email, password });
  assert.equal(signup.status, 202);
  const { challengeId } = await signup.json();
  const verify = await post('signup/verify', { email, challengeId, otp: mailbox.outbox.get(email).code });
  assert.equal(verify.status, 201);
  const data = await verify.json();
  return { ...data, setCookies: verify.headers.getSetCookie() };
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
  mailbox.restore();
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

test('assistant resolves a follow-up only within the signed-in player’s own games', async () => {
  const account = await createVerifiedUser({name: 'Owner', email: crypto.randomUUID() + '@sec-test.local'});
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + account.token };
  const created = await fetch(baseUrl + '/api/journeys', {
    method: 'POST', headers, body: JSON.stringify({title: 'Lighthouse', personalNotes: 'Look for the blue flower'}),
  });
  assert.equal(created.status, 201);
  const { journey } = await created.json();
  const chat = async auth => {
    const res = await fetch(baseUrl + '/api/ai/chat', {
      method: 'POST', headers: auth,
      body: JSON.stringify({message: 'Show my notes for it', contextId: journey.id}),
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return res.json();
  };
  assert.match((await chat(headers)).reply, /blue flower/);
  const other = await createVerifiedUser({name: 'Other', email: crypto.randomUUID() + '@sec-test.local'});
  const result = await chat({...headers, Authorization:'Bearer ' + other.token});
  assert.equal(result.contextId, null);
  assert.doesNotMatch(JSON.stringify(result), /blue flower|Lighthouse/);
  assert.doesNotMatch(JSON.stringify(await chat({'Content-Type':'application/json'})), /blue flower|Lighthouse/);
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

test('signup waits for inbox verification and rejects stale, expired, reused, and incorrect codes', async () => {
  const email = 'otp-' + crypto.randomUUID() + '@sec-test.local';
  const password = 'LocalTesting123!';
  const request = await post('signup', { email, name: 'Tester', password });
  assert.equal(request.status, 202);
  assert.equal(request.headers.getSetCookie().length, 0);
  const data = await request.json();
  assert.deepEqual(Object.keys(data).sort(), ['challengeId', 'expiresIn', 'resendAfter']);
  const first = { email, challengeId:data.challengeId, otp:mailbox.outbox.get(email).code };
  assert.equal((await post('login', { email, password })).status, 401);
  assert.equal((await post('signup/resend', first)).status, 429);
  const db = readDb();
  assert.equal(db.users.some(u => u.email === email), false);
  assert.ok(!JSON.stringify(db.pendingOtps[email]).includes(first.challengeId));
  db.pendingOtps[email].sentAt -= 61000;
  writeDb(db);
  const next = await post('signup/resend', first);
  assert.equal(next.status, 202);
  const second = { email, challengeId:(await next.json()).challengeId, otp:mailbox.outbox.get(email).code };
  assert.equal((await post('signup/verify', first)).status, 400);
  assert.equal((await post('signup/verify', { ...second, otp:'123' })).status, 400);
  const wrong = second.otp === '123456' ? '000000' : '123456';
  for(let i=0; i<5; i++) {
    assert.equal((await post('signup/verify', { ...second, otp:wrong })).status, i === 4 ? 429 : 400);
  }
  assert.equal((await post('signup/verify', second)).status, 400);
  const saved = readDb();
  saved.pendingOtps[email].sentAt -= 61000;
  writeDb(saved);
  const third = await post('signup/resend', second);
  const valid = { email, challengeId:(await third.json()).challengeId, otp:mailbox.outbox.get(email).code };
  assert.equal((await post('signup/verify', valid)).status, 201);
  assert.equal((await post('signup/verify', valid)).status, 400);
  const reset = await post('password-reset/request', { email });
  const expired = { email, challengeId:(await reset.json()).challengeId, otp:mailbox.outbox.get(email).code, newPassword:password };
  const after = readDb();
  after.resetTokens[email].expiresAt = Date.now() - 100;
  writeDb(after);
  assert.equal((await post('password-reset/confirm', expired)).status, 400);
});

test('password reset is single use, revokes existing sessions and keeps the same library', async () => {
  const email = 'reset-' + crypto.randomUUID() + '@sec-test.local';
  const password = 'LongOldPassword!';
  const {token, user} = await createVerifiedUser({name:'Sample', email, password});
  const unknown = await post('password-reset/request', {email:'missing@sec-test.local'});
  assert.equal(unknown.status, 202);
  assert.equal(mailbox.outbox.has('missing@sec-test.local'), false);
  const request = await post('password-reset/request', {email});
  assert.equal(request.status, 202);
  const {challengeId} = await request.json();
  const message = mailbox.outbox.get(email);
  assert.match(message.subject, /Reset/);
  const confirm = { email, challengeId, otp:message.code, newPassword:'NewLocalPassword!' };
  assert.equal((await post('signup/verify', confirm)).status, 400);
  assert.equal((await post('password-reset/confirm', confirm)).status, 200);
  assert.equal((await post('password-reset/confirm', confirm)).status, 400);
  const me = await fetch(baseUrl + '/api/auth/me', {headers:{Authorization:'Bearer ' + token}});
  assert.equal(me.status, 401);
  assert.equal((await post('login', {email,password})).status, 401);
  const login = await post('login', {email,password:confirm.newPassword});
  assert.equal((await login.json()).user.id, user.id);
});

test('no account or preview link on provider failure or missing credentials', async () => {
  const email = 'fail-' + crypto.randomUUID() + '@sec-test.local';
  const body = {email, name:'Sample',password:'LongOldPassword!'};
  const result = await post('signup',body);
  assert.equal(result.status, 503);
  assert.deepEqual(Object.keys(await result.json()), ['error']);
  assert.equal(readDb().users.some(user=>user.email===email), false);
  delete process.env.SMTP_PASS;
  try {
    assert.equal((await post('signup',body)).status, 503);
  } finally { process.env.SMTP_PASS='mock-only'; }
});

test('Gmail HTTPS transport sends a MIME message to one destination and handles provider refusal', async () => {
  const {sendOtpEmail} = await import('../server/mailer.js');
  const fetchOriginal = globalThis.fetch;
  const original = {
    MAIL_TRANSPORT: process.env.MAIL_TRANSPORT, GMAIL_CLIENT_ID: process.env.GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET: process.env.GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN,
  };
  Object.assign(process.env, {
    MAIL_TRANSPORT: 'gmail-api', GMAIL_CLIENT_ID:'test-client', GMAIL_CLIENT_SECRET:'test-secret',
    GMAIL_REFRESH_TOKEN:'test-refresh',
  });
  const requests = [];
  let refuse = false;
  globalThis.fetch = async (url, options) => {
    requests.push({url, options});
    if (url === 'https://oauth2.googleapis.com/token') {
      assert.equal(options.body.get('grant_type'), 'refresh_token');
      return Response.json({access_token:'fake-access'});
    }
    assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    assert.equal(options.headers.Authorization,'Bearer fake-access');
    return refuse ? new Response('',{status:403}) : Response.json({id:'test-id'});
  };
  try {
    const params = {toEmail:'mailbox@sec-test.local',purpose:'reset',otpCode:'001234'};
    await sendOtpEmail(params);
    assert.equal(requests.length,2);
    const mime = Buffer.from(JSON.parse(requests[1].options.body).raw,'base64url').toString();
    assert.match(mime,/To: mailbox@sec-test\.local/);
    assert.match(mime,/001234/);
    assert.doesNotMatch(mime,/test-secret|fake-access|test-refresh/);
    refuse = true;
    await assert.rejects(sendOtpEmail(params),/Gmail rejected/);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const [key,value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('missing sender blocks signup and reset without creating an account or a session', async () => {
  const saved = process.env.SMTP_USER;
  delete process.env.SMTP_USER;
  try {
    const status = await fetch(baseUrl + '/api/auth/email-status');
    assert.equal(status.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await status.json(), { configured: false, verificationRequired: true });
    const email = 'disabled-' + crypto.randomUUID() + '@sec-test.local';
    const signup = await post('signup', { email, name: 'Offline', password: 'TestPassword123' });
    assert.equal(signup.status, 503);
    assert.deepEqual(signup.headers.getSetCookie(), []);
    assert.equal((await post('password-reset/request', { email })).status, 503);
    assert.equal((await post('signup/verify', {email, otp:'000000'})).status, 400);
    const db = readDb();
    assert.ok(!db.pendingOtps[email] && !db.resetTokens[email]);
    assert.ok(!db.users.some(u => u.email === email));
  } finally { process.env.SMTP_USER = saved; }
});

test('explicit signup pause creates unverified users only and leaves resets protected', async () => {
  const saved = process.env.SMTP_USER;
  const email = 'pause-' + crypto.randomUUID() + '@sec-test.local';
  const password = 'LocalTesting123!';
  const signup = { name: 'Player', email, password };
  try {
    delete process.env.SMTP_USER;
    assert.equal((await post('signup', { ...signup, verificationRequired: false })).status, 503);
    process.env.SIGNUP_EMAIL_VERIFICATION = 'paused';
    const status = await fetch(baseUrl + '/api/auth/email-status');
    assert.deepEqual(await status.json(), { configured: false, verificationRequired: false });
    assert.equal((await post('signup', { ...signup, email: 'a@example.com' })).status, 400);
    assert.equal((await post('signup', { ...signup, password: 'short' })).status, 400);
    const response = await post('signup', signup);
    assert.equal(response.status, 201);
    assert.ok(response.headers.getSetCookie().some(c => c.startsWith('gamereco_session=')));
    const data = await response.json();
    assert.equal(data.user.email, email);
    assert.equal(data.challengeId, undefined);
    assert.equal(mailbox.outbox.has(email), false);
    const db = readDb();
    assert.equal(db.users.find(u => u.email === email).emailVerifiedAt, null);
    assert.ok(!db.pendingOtps[email]);
    assert.equal((await post('signup', signup)).status, 409);
    assert.equal((await post('password-reset/request', { email })).status, 503);
    assert.equal((await post('password-reset/confirm', { email, newPassword: password })).status, 400);
    delete process.env.SIGNUP_EMAIL_VERIFICATION;
    assert.equal((await post('login', {email, password})).status, 200);
    assert.equal((await post('signup', { ...signup, email: 'other-' + email })).status, 503);
    process.env.SMTP_USER = saved;
    assert.equal((await post('signup', { ...signup, email: 'other-' + email })).status, 202);
  } finally {
    delete process.env.SIGNUP_EMAIL_VERIFICATION;
    process.env.SMTP_USER = saved;
  }
});
