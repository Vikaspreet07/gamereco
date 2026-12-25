# gamereco — Security Fixes Log

## Files Modified & Created

- **Created [server/security.js](server/security.js):**
  - `securityHeadersMiddleware`: Sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `Strict-Transport-Security` (production).
  - `corsMiddleware`: Enforces origin allowlist (same-origin, local dev, and `ALLOWED_ORIGINS` env var).
  - `csrfProtection`: Enforces `gamereco_csrf` cookie matching `X-CSRF-Token` header on cookie-authenticated `POST`/`PATCH`/`DELETE` requests.
  - `createRateLimiter`: Sliding-window IP rate limiter with memory cleanup.
  - `isValidHttpUrl` & `clampString`: Input validation and sanitization helpers.
  - `generateTotpSecret`, `generateTotpCode`, `verifyTotpCode`: Standard RFC 6238 TOTP MFA using Node `crypto.createHmac` and `crypto.timingSafeEqual`.
  - `logSecurityEvent` & `readRecentSecurityEvents`: JSONL security event logger with automatic redaction of passwords, tokens, and secrets.
- **Updated [server/db.js](server/db.js):**
  - Upgraded `bcrypt` cost factor to `12`.
  - Added user fields `role`, `mfaEnabled`, `mfaSecret`, `failedLoginAttempts`, `lockedUntil`, and `resetTokens`.
  - Implemented atomic writes (`.tmp` + `renameSync`) with `0o600` file permissions.
- **Updated [server/index.js](server/index.js):**
  - Added session expiration (7d max, 24h idle) and `POST /api/auth/logout-all`.
  - Added account lockout after 5 failed login attempts (5-minute lock).
  - Added MFA endpoints (`/api/auth/mfa/setup`, `/api/auth/mfa/enable`, `/api/auth/mfa/disable`) and login MFA enforcement.
  - Added password reset endpoints (`/api/auth/password-reset/request`, `/api/auth/password-reset/confirm`).
  - Added RBAC + MFA protected `/api/admin/security-events`.
  - Added endpoint-specific rate limiters (`auth`, `ai`, `api`), strict `appId` regex, `http(s)` image URL validation, and global error handler.
- **Updated [src/api.js](src/api.js):**
  - Automatically attaches `X-CSRF-Token` from `gamereco_csrf` cookie on `POST`/`PATCH`/`DELETE` requests.
- **Updated [package.json](package.json) & Created [tests/security.test.js](tests/security.test.js) & [.github/workflows/security.yml](.github/workflows/security.yml):**
  - Added `npm run test:security` defensive security regression suite and GitHub Actions CI checks.
