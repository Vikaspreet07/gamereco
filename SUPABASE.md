# GameReco on Supabase

GameReco uses its own sign-in system and a server-only PostgreSQL connection.
The app keeps the existing JSON format for accounts, game libraries, sessions, sagas and rank data in one private row. This is suitable for a small vault. For a larger service, split the data into per-user records to reduce concurrent edit conflicts.

## Before switching the live service

- Save a private backup of the active service's data before restarting it. The local development file is separate from the Render filesystem. A new database starts empty.
- If existing accounts matter, keep the current service running until a verified export is available. Never commit the data file or paste credentials in chat.
- Run [the setup SQL](server/supabase.sql) once in the dedicated Supabase project's SQL Editor. Repeating this step preserves the current row. Keep `gamereco_private` out of the exposed Data API schemas.
- For an existing database, check which schema contains the current data before switching. This setup does not import a legacy public table or a local file.

## Server settings

1. Copy the PostgreSQL **Session pooler** connection string from the project's Connect dialog. Use the password for the database login, with special characters URL-encoded. Keep the connection string in the hosting provider's server environment.
2. Set `DATABASE_PROVIDER=supabase` and `DATABASE_URL` on the GameReco web service. Use the setup SQL's owner or a dedicated role with only schema usage and row read/write access, with an appropriate row security policy. Never use a browser-exposed `VITE_` variable.
3. TLS verification is enabled for Supabase. If the server requires a private certificate authority, set `DATABASE_CA_CERT` to the PEM certificate from the project's database settings.
4. Deploy the matching server code and environment together. Check `/api/health/db` for `postgresql` and `persistent: true`. Verify a test game survives sign-out and sign-in and a later restart.
5. A conflict returns HTTP 409. Refresh before retrying. If the database is unavailable, the app reports an error instead of reverting to local storage.

[Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Render storage](https://render.com/docs/disks)
