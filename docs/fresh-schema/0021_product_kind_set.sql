-- FRESH CLEAN SCHEMA — 0021 product kind SET
-- technical_design/42 §2: a set of stones is a sellable entity. Its code is
-- T-{FAM}-{VAR}-{CCVV}-{NNNNN}, parallel to G-/P-/S-/J-.
--
-- This file contains ONLY the enum addition on purpose. PostgreSQL allows
-- ALTER TYPE ... ADD VALUE inside a transaction, but the new value cannot be
-- used until that transaction commits. The migration runner applies each file
-- in its own transaction, so 0022 can safely reference 'SET'.

ALTER TYPE fresh.product_kind ADD VALUE IF NOT EXISTS 'SET';
