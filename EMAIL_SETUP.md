# GameReco email verification

New accounts require a six-digit email code. Password resets require a separate code and revoke active sessions. Normal password login stays unchanged. Codes expire in ten minutes, allow five wrong attempts, and have a one-minute resend cooldown. Requesting a replacement invalidates the previous challenge. Keep the verification form open while checking email.

## Temporary signup pause for email verification

To accept signups without inbox confirmation, set `SIGNUP_EMAIL_VERIFICATION=paused` on the server and redeploy. This allows someone to register an address they do not own. These accounts have no verification timestamp. Email format and domain checks still apply. Password resets always require proof of inbox access and are unavailable without a configured sender.

To restore verification for new accounts, configure the sender, remove the setting or set it to `required`, then redeploy. Existing accounts can still log in. A successful email password reset verifies the address. Server errors and missing mail credentials never switch verification off automatically.

## Before switching the live site

Set up the sender on the server and test a new account and password reset with an inbox you control. A missing sender blocks new signups and resets. Check that `/api/health/db` reports PostgreSQL before relying on saved accounts across Render restarts. This change does not enable Supabase Auth or transfer passwords to Gmail.

Keep all real settings in server secrets. Never put credentials in `.env.example`, browser code, a `VITE_` variable, chat or a screenshot.

## Gmail on Render Free

[Render blocks common SMTP ports on free web services](https://render.com/docs/outbound-connections). The Gmail API sends from the same mailbox over HTTPS.

1. In [Google Cloud](https://console.cloud.google.com/apis/library/gmail.googleapis.com), select a project and enable the Gmail API. Use a dedicated sender mailbox if possible.
2. Configure the OAuth consent screen. Create a web application OAuth client for a trusted redirect URI. For a one-time setup using [Google OAuth Playground](https://developers.google.com/oauthplayground/), register its exact redirect URI `https://developers.google.com/oauthplayground`. In the Playground settings, select **Use your own OAuth credentials**, enter the client credentials there and choose offline access.
3. Authorize only `https://www.googleapis.com/auth/gmail.send` with the sending account. Exchange the authorization code for tokens and keep the refresh token private. Use the refresh token, which is distinct from the short-lived access token. [Google OAuth guidance](https://developers.google.com/identity/protocols/oauth2/web-server) covers offline access. [Google token expiry](https://developers.google.com/identity/protocols/oauth2#expiration) explains why an external app in Testing may need reauthorization after seven days.
4. In Render, open **gamereco-1 → Environment** and save these server variables for the release.

| Variable | Value |
| --- | --- |
| MAIL_TRANSPORT | gmail-api |
| SMTP_USER | Gmail or Workspace sender address |
| GMAIL_CLIENT_ID | Google OAuth client ID |
| GMAIL_CLIENT_SECRET | Google OAuth client secret |
| GMAIL_REFRESH_TOKEN | Refresh token for the sender |

The server requests an access token and [sends the mail through Gmail](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send). It never sends the Google credentials to the player.

## Direct Gmail SMTP on a compatible host

Use `MAIL_TRANSPORT=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, and `SMTP_USER` set to the sending address. Set `SMTP_PASS` to a [Google app password](https://support.google.com/accounts/answer/185833) for a mailbox with two-step verification. Some Workspace policies disable app passwords. Use the HTTPS option if the mailbox cannot issue one. Port 587 with STARTTLS is also supported.

For local development, store the selected variables in the ignored `.env` file. Leave `DATABASE_URL` empty for local-only data. Run `node --env-file=.env server/index.js` and `npm run client` in separate terminals. The normal production start reads the hosting service's environment.

## Verify before launch

- Request signup and confirm the inbox receives the code. The account should become available only after verification.
- After a minute, request a replacement. Only the newest challenge should work.
- Select **Forgot password?**, use the new code, then check that the previous password and prior sessions are invalid.
- If mail fails, check the sender's authorization, account limits and provider delivery history. The server logs a delivery failure without the code. Reset requests use a generic message so they do not disclose which accounts exist.

Automated tests use isolated test addresses and mock delivery. They never email a real inbox.
