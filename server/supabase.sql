-- Run once in the Supabase SQL Editor on a dedicated GameReco database.
-- Only the server connects. Keep gamereco_private out of exposed API schemas.
BEGIN;
CREATE SCHEMA IF NOT EXISTS gamereco_private;
REVOKE ALL ON SCHEMA gamereco_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS gamereco_private.gamereco_store (
  id text PRIMARY KEY CHECK (id = 'main'),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE gamereco_private.gamereco_store ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE gamereco_private.gamereco_store FROM PUBLIC, anon, authenticated;
INSERT INTO gamereco_private.gamereco_store (id, payload)
VALUES ('main', '{"users":[],"sessions":{},"pendingOtps":{},"resetTokens":{},"journeys":[],"userSagas":{}}')
ON CONFLICT (id) DO NOTHING;
COMMIT;
