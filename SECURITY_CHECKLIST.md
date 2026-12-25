# gamereco — OWASP ASVS Security Checklist

| Control Area | Requirement | Status | Implementation |
| --- | --- | --- | --- |
| **V2 Auth** | Strong password hashing (`bcryptjs`, cost 12) | Implemented | [server/db.js](server/db.js) |
| **V2 Auth** | Brute-force rate limiting & 5-attempt lockout | Implemented | [server/index.js](server/index.js), [server/security.js](server/security.js) |
| **V2 Auth** | Multi-Factor Authentication (RFC 6238 TOTP) | Implemented | [server/security.js](server/security.js), `/api/auth/mfa/*` |
| **V2 Auth** | Password reset with hashed, expiring (15m) tokens | Implemented | `/api/auth/password-reset/*` |
| **V3 Session** | `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS) cookies | Implemented | `setSessionCookie` in [server/index.js](server/index.js) |
| **V3 Session** | Session expiration (7d max, 24h idle) & `logout-all` | Implemented | `getAuthContext`, `/api/auth/logout-all` |
| **V4 Access** | Server-side ownership checks on every journey | Implemented | `userId === user.id` on `PATCH`/`POST`/`DELETE` |
| **V4 Access** | RBAC + MFA enforcement for admin endpoints | Implemented | `requireRole('admin')` on `/api/admin/security-events` |
| **V4 CSRF** | Double-submit CSRF token on cookie mutations | Implemented | `csrfProtection` + `X-CSRF-Token` in [src/api.js](src/api.js) |
| **V5 Input** | Strict `appId` regex & `http(s)` URL validation | Implemented | `isValidHttpUrl`, `clampString` |
| **V5 Input** | Bounded request body (`512kb`) & field lengths | Implemented | `express.json({ limit: '512kb' })` |
| **V7 Logging** | Structured security log with secret redaction | Implemented | `logSecurityEvent` in [server/security.js](server/security.js) |
| **V13 API** | Restrictive CORS allowlist | Implemented | `corsMiddleware` in [server/security.js](server/security.js) |
| **V14 HTTP** | `Content-Security-Policy`, `X-Frame-Options`, `HSTS` | Implemented | `securityHeadersMiddleware` in [server/security.js](server/security.js) |
| **V14 CI** | Automated `npm audit`, build, and security tests | Implemented | [.github/workflows/security.yml](.github/workflows/security.yml) |
