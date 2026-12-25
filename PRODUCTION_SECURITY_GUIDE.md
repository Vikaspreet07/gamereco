# gamereco — Production Security & Operations Guide

## 1. Required Environment Variables

Configure these in **Render** / **Vercel** Environment Settings before going live:

| Variable | Example | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables HSTS and production security defaults |
| `ALLOWED_ORIGINS` | `https://gamereco.onrender.com,https://gamereco.vercel.app` | Comma-separated CORS allowlist |

*Never commit `.env` files, API keys, or secrets to GitHub.*

## 2. HTTPS, CDN, WAF & DDoS Recommendations

- **HTTPS:** Both Render and Vercel terminate TLS automatically. `Strict-Transport-Security` is enabled in production.
- **CDN / WAF / DDoS:** Place **Cloudflare** (or Vercel Edge Network) in front of your custom domain with:
  - Managed WAF ruleset (OWASP Core Ruleset)
  - Bot Fight Mode / rate-limiting rules on `/api/auth/*` and `/api/ai/chat`
  - TLS 1.2+ minimum with Automatic HTTPS Rewrites

## 3. Database & Backup Procedures

- **Current Storage:** `data/db.json` (or `/tmp/gamereco-data/db.json` on Vercel) uses atomic writes and `0o600` permissions.
- **Production Upgrade:** For multi-user production traffic, migrate `server/db.js` to **managed PostgreSQL** (e.g., Render Postgres / Neon / Supabase) using:
  - Parameterized queries (`pg` / Prisma / Drizzle)
  - Least-privilege database user (no `SUPERUSER`, `SELECT/INSERT/UPDATE/DELETE` on app tables only)
  - Encrypted connections (`sslmode=require`)
  - Automated daily encrypted snapshots with 30-day retention and tested restore drills

## 4. Monitoring & Alerting

Security events are written to `data/security.log` (JSON Lines) with sensitive fields redacted. Configure log forwarding (e.g., Datadog, Better Stack, or Render Log Streams) and alert on:
- `AUTH_ACCOUNT_LOCKED` or spikes in `AUTH_LOGIN_FAILED` (>10 in 5 min)
- `CSRF_REJECTED` or `CORS_BLOCKED` spikes
- `ACCESS_DENIED` / `ADMIN_MFA_REQUIRED`
- `RATE_LIMIT_EXCEEDED`
- `UNHANDLED_ERROR`

## 5. Automated Dependency & Security Checks

Run locally or via GitHub Actions ([.github/workflows/security.yml](.github/workflows/security.yml)):
```bash
npm audit --audit-level=high
npm run build
npm run test:security
```
