# gamereco — Security Architecture & Assessment Report

**Baseline:** OWASP ASVS Level 2 (with selected Level 3 controls)  
**Assessment Date:** 2026-12-25  
**Scope:** Frontend (`src/`), Backend API (`server/`), Data Storage (`server/db.js`), Deployment (`vercel.json`, `api/index.js`, `.github/workflows/security.yml`)

---

## 1. Executive Summary

A full-stack security review and hardening pass was performed on **gamereco** while preserving its existing UI, design, and features. Dependency auditing (`npm audit`) reported **0 known vulnerabilities** across all production and development dependencies.

### Security Controls: Before vs. After

| Domain | Before | After |
| --- | --- | --- |
| **Session Lifecycle** | Non-expiring session tokens; no logout-all | 7-day max lifetime, 24h idle timeout, `POST /api/auth/logout-all` revocation |
| **Password & Lockout** | `bcryptjs` cost 10; no account lockout | `bcryptjs` cost 12; 5-attempt account lockout (5 min); SHA-256 hashed 15-min reset tokens |
| **MFA (TOTP)** | Not implemented | RFC 6238 TOTP (`sha1`, 6-digit, 30s) setup, enable, disable, and login enforcement |
| **RBAC & Admin** | No role separation | `role` (`user` / `admin`) + `requireRole('admin')` requiring MFA verification |
| **CSRF Protection** | Cookie auth without CSRF check | Double-submit `gamereco_csrf` cookie + `X-CSRF-Token` header on state-changing routes |
| **CORS & Headers** | No CORS policy; no CSP | Origin allowlist CORS; strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `HSTS` |
| **Input Validation** | Unbounded strings; unvalidated `appId` & image URLs | Strict `appId` regex (`/^\d{1,10}$/`), `http(s):` URL validation, clamped string/number bounds |
| **Rate Limiting** | Auth routes only | Endpoint-specific limiters (`auth`: 15/15m, `ai`: 30/10m, `api`: 120/1m) |
| **Data & Logging** | Direct JSON write; no security event log | Atomic temp-file + rename writes (`0o600`), redacted JSONL security log (`data/security.log`) |
| **Verification** | Manual smoke checks only | Automated `node:test` security regression suite + GitHub Actions CI workflow |

---

## 2. Findings by Priority

### Critical
- **Missing CSRF Protection on Cookie-Authenticated Mutations (Resolved):** State-changing endpoints (`POST`, `PATCH`, `DELETE`) accepted `gamereco_session` cookies without verifying request origin/token. Fixed via double-submit CSRF validation (`csrfProtection`) and client `X-CSRF-Token` header injection.

### High
- **Unbounded Session Lifetime & No Bulk Revocation (Resolved):** Sessions never expired. Fixed with 7-day absolute expiry, 24-hour sliding idle timeout, and `/api/auth/logout-all`.
- **Missing MFA & Admin Access Controls (Resolved):** Added RFC 6238 TOTP MFA and `requireRole('admin')` enforcing both `admin` role and `mfaVerified` session state.
- **Unvalidated Image URLs & `appId` Parameter (Resolved):** Added `isValidHttpUrl` (blocking `javascript:`/`data:` URIs) and strict numeric `appId` validation (`/^\d{1,10}$/`) to prevent XSS URIs and upstream path injection.

### Medium
- **Missing Content Security Policy & Restrictive CORS (Resolved):** Added `Content-Security-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, and explicit CORS allowlist.
- **Missing Rate Limiting on AI & General API Routes (Resolved):** Added sliding-window rate limiters for `/api/ai/chat` and `/api/*`.
- **Non-Atomic JSON Persistence & Missing Security Audit Log (Resolved):** Implemented atomic file writes (`0o600`) and `logSecurityEvent` with automatic secret/token redaction.

### Low
- **Password Minimum Length & Error Handling (Resolved):** Increased minimum signup password length to 6 characters and added a global Express error handler so stack traces are never returned to clients.

---

## 3. Verification & Test Results

- **`npm run test:security`:** 5 / 5 security regression tests passed (headers/CSP, input validation, CSRF enforcement, IDOR & RBAC, MFA & `logout-all`).
- **`npm run build`:** Vite production bundle built cleanly (`dist/`).
- **`npm audit`:** 0 vulnerabilities found.

---

## 4. Remaining Risks & Production Readiness

1. **JSON File Persistence vs. Managed Database:** `data/db.json` (and `/tmp/gamereco-data/db.json` on Vercel) is suitable for single-instance/prototype deployments; serverless cold starts on Vercel clear `/tmp`. For multi-instance production scale, migrate `server/db.js` to managed PostgreSQL with least-privilege DB roles.
2. **Email Delivery for Password Reset:** `/api/auth/password-reset/request` generates and stores SHA-256-hashed 15-minute reset tokens; integrate a transactional email provider (e.g., Resend/Postmark) to deliver reset links in production.
3. **In-Memory Rate Limiting:** Move `createRateLimiter` state to Redis when scaling horizontally across multiple server instances.

**Note:** No system can claim 100% security. With the implemented OWASP ASVS Level 2/3 controls and automated CI checks, **gamereco** is substantially hardened for production deployment once managed DB persistence and email delivery are connected.
