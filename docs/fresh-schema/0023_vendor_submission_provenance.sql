-- FRESH CLEAN SCHEMA — 0023 vendor submission provenance
-- Bulk vendor imports (Starlanka / Gemstock) keep the raw source record in the
-- existing fresh.vendor_submissions.payload JSONB. These columns make the
-- ledger queryable and idempotent without adding a staging schema.
--
-- Rule (technical_design/43 §3): only APPROVED submissions enter the
-- catalogue; resulting_ref records the semantic code we minted.
-- Additive to 0001–0022. Idempotent for re-application.

BEGIN;

ALTER TABLE fresh.vendor_submissions
  ADD COLUMN IF NOT EXISTS vendor_ref text;
ALTER TABLE fresh.vendor_submissions
  ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE fresh.vendor_submissions
  ADD COLUMN IF NOT EXISTS source_snapshot_path text;
ALTER TABLE fresh.vendor_submissions
  ADD COLUMN IF NOT EXISTS source_sha256 char(64);
ALTER TABLE fresh.vendor_submissions
  ADD COLUMN IF NOT EXISTS import_batch text;

-- a vendor's own reference is unique inside that vendor, exactly like the
-- catalogue tables; re-importing the same record updates the same ledger row
CREATE UNIQUE INDEX IF NOT EXISTS vendor_submissions_vendor_ref_uq
  ON fresh.vendor_submissions (vendor_id, vendor_ref)
  WHERE vendor_ref IS NOT NULL;

CREATE INDEX IF NOT EXISTS vendor_submissions_import_batch_idx
  ON fresh.vendor_submissions (import_batch)
  WHERE import_batch IS NOT NULL;

COMMIT;
