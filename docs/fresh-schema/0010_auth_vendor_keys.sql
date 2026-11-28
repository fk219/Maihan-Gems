-- FRESH CLEAN SCHEMA — 0010 auth additions: vendor API keys
-- Vendor secret is shown ONCE at onboarding approval; only its SHA-256 is stored.

BEGIN;

ALTER TABLE fresh.vendor_onboarding ADD COLUMN IF NOT EXISTS api_key_hash text;
ALTER TABLE fresh.customers      ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

COMMIT;

-- Search quality: trigram index for fuzzy gemstone matching.
-- The shared dev database carries pg_trgm in public; reuse it there so the
-- fresh schema never moves the extension away from the legacy public schema.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS gemstones_name_trgm_idx ON fresh.gemstones USING gin (name public.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS gemstones_slug_trgm_idx ON fresh.gemstones USING gin (slug public.gin_trgm_ops);
