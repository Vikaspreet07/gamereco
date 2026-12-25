# gamereco — Comprehensive Defensive Security Review

**Baseline:** OWASP Top 10 & OWASP ASVS Level 2 (with selected Level 3 controls)  
**Review Date:** 2026-12-25  
**Scope:** Frontend (`src/`), Backend (`server/`), Email OTP (`server/mailer.js`), Data Layer (`server/db.js`), Deployment (`vercel.json`, `api/index.js`, `.github/workflows/security.yml`), Dependencies (`package.json`)

---

## 1. Review Coverage (15 Security Areas)

| # | Area | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1 | Authentication & authorization | Hardened | Email OTP signup, 5-attempt lockout, `requireAuth`, owner checks on all journeys |
| 2 | Password storage & session management | Hardened | `bcryptjs` cost 12; `HttpOnly`/`SameSite=Lax`/`Secure` cookies; 7d max / 24h idle expiry; `/api/auth/logout-all`; no `localStorage` token storage |
| 3 | SQL injection prevention | N/A (No SQL) | Uses JSON file persistence (`server/db.js`), no SQL queries constructed |
| 4 | Cross-site scripting (XSS) prevention | Hardened | React JSX escaping; `isValidHttpUrl` blocks `javascript:`/`data:` image URLs; strict CSP; `escapeHtml` in email templates |
| 5 | Cross-site request forgery (CSRF) protection | Hardened | Double-submit `gamereco_csrf` cookie + `X-CSRF-Token` header on cookie-authenticated mutations |
| 6 | API security & access permissions | Hardened | Rate limiters (`auth`, `ai`, `api`), `512kb` JSON limit, strict `appId` regex |
| 7 | Exposed API keys, secrets & env vars | Verified Clean | No hardcoded secrets or keys in `src/` or `server/`; SMTP uses `process.env` |
| 8 | Input validation & file upload security | Hardened | `clampString` bounds, URL protocol checks, no file upload endpoints exposed |
| 9 | Database security & access rules | Hardened (Local) | Atomic `.tmp` + `renameSync` writes, `0o600` file mode, automatic expired-record pruning; **see Remaining Risks for production DB** |
| 10 | HTTP security headers & CORS configuration | Hardened | `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `HSTS`, CORS origin allowlist |
| 11 | Outdated dependencies & advisories | Verified Clean | `npm audit` reported **0 vulnerabilities** (`critical: 0, high: 0, moderate: 0, low: 0`) |
| 12 | Rate limiting & brute-force protection | Hardened | Sliding-window IP rate limiters + 5-attempt account lockout |
| 13 | Admin panel & user role permissions | Hardened | RBAC (`requireRole('admin')`) + MFA requirement on `/api/admin/security-events` |
| 14 | Sensitive data exposure & error handling | Hardened | `sanitizeUser` omits hashes/secrets; `security.js` redacts logs; global error handler hides stack traces |
| 15 | OWASP Top 10 best practices | Applied | Controls mapped across A01–A10 |

---

## 2. Detailed Findings & Fixes

### Finding 1: HTML Injection in Verification Email Template (FIXED)
- **Severity:** High
- **Affected File:** `server/mailer.js` (lines 88–94)
- **Simple Explanation:** The user's `name` during signup was placed directly inside the HTML email body without escaping `<` or `>`. Someone could type HTML tags in their name and make the verification email look like it came with malicious links.
- **Potential Impact:** Phishing or HTML/CSS injection inside official verification emails.
- **Fix Implemented:** Added `escapeHtml(name)` in `server/mailer.js` before inserting `safeName` into the HTML email template.

### Finding 2: Session Token Stored in Browser `localStorage` (FIXED)
- **Severity:** Medium
- **Affected File:** `src/api.js` (lines 1–15)
- **Simple Explanation:** Even though the server set a secure `HttpOnly` cookie, the frontend also saved a copy of the session token in `localStorage`, which JavaScript can read.
- **Potential Impact:** If an XSS bug ever occurred, a script could read the token from `localStorage`.
- **Fix Implemented:** Removed `localStorage` token persistence in `src/api.js` and cleared any legacy `gamereco_token` key, relying solely on `HttpOnly` cookies + `X-CSRF-Token`.

### Finding 3: Outbound `fetch()` Calls Lacked Request Timeouts (FIXED)
- **Severity:** Medium
- **Affected File:** `server/index.js` (lines 550, 586, 800)
- **Simple Explanation:** Requests from the server to Steam's API had no timeout. If Steam hung or responded slowly, repeated searches could tie up server connections.
- **Potential Impact:** Resource exhaustion / slowloris-style denial of service.
- **Fix Implemented:** Added `signal: AbortSignal.timeout(5000)` to all outbound `fetch()` calls in `server/index.js`.

### Finding 4: Expired OTPs, Reset Tokens, and Sessions Not Automatically Pruned (FIXED)
- **Severity:** Low
- **Affected File:** `server/db.js` (lines 168–185)
- **Simple Explanation:** Expired OTPs and sessions were only cleaned up when someone tried to use that exact entry again, allowing expired records to accumulate in `db.json`.
- **Potential Impact:** Unbounded growth of `db.json` under automated signup/reset traffic.
- **Fix Implemented:** Added `pruneExpiredRecords(db)` inside `writeDb()` in `server/db.js`.

### Finding 5: Previously Remediated Baseline Gaps (FIXED Earlier)
- **CSRF Protection (`server/security.js`, `src/api.js`):** Double-submit `gamereco_csrf` + `X-CSRF-Token` on cookie-authenticated mutations.
- **Real Email OTP & Fake Account Removal (`server/mailer.js`, `server/db.js`, `src/components/AuthModal.jsx`):** Removed `demo-user` / `demo@gamereco.app`; added DNS MX + disposable-domain checks and 6-digit email OTP verification; minimum 6-char password.
- **CSP, CORS, Headers, Rate Limiting, MFA & RBAC (`server/security.js`, `server/index.js`):** Implemented and verified via automated tests.

---

## 3. Unresolved Risks & What Could Not Be Verified

1. **Account Enumeration on Signup (`409 Conflict`):** `POST /api/auth/signup` (`server/index.js`) still returns `409 An account with this email already exists` for already-registered emails (kept for clear user UX; can be masked if strict anti-enumeration is required).
2. **Live SMTP Email Delivery:** Real SMTP delivery (`nodemailer`) could not be tested live here because `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` environment variables are not set in this local workspace. (OTP hashing, verification, expiry, and fake-domain rejection were verified in `tests/security.test.js`.)
3. **JSON Persistence in Serverless Environments:** `data/db.json` (and `/tmp/gamereco-data/db.json` on Vercel) is ephemeral on serverless cold starts and single-instance only. Migrate to managed PostgreSQL with parameterized queries before scaling to multi-instance production.
4. **Live Production Infrastructure:** Live Render/Vercel TLS, DNS, WAF, and DDoS rules were not directly tested from this local environment.

---

## 4. Verification Results

- `npm run test:security`: **6 / 6 passed**
- `npm run build`: **Passed** (`vite build`)
- `npm audit`: **0 vulnerabilities**
