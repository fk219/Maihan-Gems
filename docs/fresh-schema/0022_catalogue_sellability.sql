-- FRESH CLEAN SCHEMA — 0022 catalogue sellability
-- Owner-approved blockers for the vendor inventory import:
--   1. loose gemstones are first-class cart and order lines;
--   2. SET products (a set of stones) with their member rows;
--   3. products can be RESERVED and SOLD, not only DRAFT/ACTIVE/ARCHIVED;
--   4. pair per-stone weights are honest NULL when only the total was observed;
--   5. a certificate may carry a document without a number.
-- Additive to 0001–0021. Idempotent for re-application.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Loose gemstones in the bag and on the order
-- ---------------------------------------------------------------------------
ALTER TABLE fresh.cart_items
  ADD COLUMN IF NOT EXISTS gemstone_id bigint REFERENCES fresh.gemstones(id);

ALTER TABLE fresh.cart_items DROP CONSTRAINT IF EXISTS cart_items_owner_kind_check;
ALTER TABLE fresh.cart_items
  ADD CONSTRAINT cart_items_owner_kind_check
  CHECK (owner_kind IN ('product','configuration','gemstone'));

ALTER TABLE fresh.cart_items DROP CONSTRAINT IF EXISTS cart_items_one_owner_ck;
ALTER TABLE fresh.cart_items
  ADD CONSTRAINT cart_items_one_owner_ck CHECK (
    (owner_kind = 'product'       AND product_id IS NOT NULL       AND configuration_id IS NULL     AND gemstone_id IS NULL) OR
    (owner_kind = 'configuration' AND configuration_id IS NOT NULL AND product_id IS NULL           AND gemstone_id IS NULL) OR
    (owner_kind = 'gemstone'      AND gemstone_id IS NOT NULL      AND product_id IS NULL           AND configuration_id IS NULL)
  );

-- one physical stone may appear once per cart
CREATE UNIQUE INDEX IF NOT EXISTS cart_items_one_gemstone_uq
  ON fresh.cart_items (cart_id, gemstone_id) WHERE gemstone_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS cart_items_gemstone_idx
  ON fresh.cart_items (gemstone_id) WHERE gemstone_id IS NOT NULL;

-- order lines: exactly one source. A direct stone line has no product and no
-- configuration; the existing gemstone_id column now serves both a direct
-- stone sale and the composition traceability of a configured product.
ALTER TABLE fresh.order_items DROP CONSTRAINT IF EXISTS order_items_one_source_ck;
ALTER TABLE fresh.order_items
  ADD CONSTRAINT order_items_one_source_ck CHECK (
    (product_id IS NOT NULL AND configuration_id IS NULL) OR
    (product_id IS NULL AND configuration_id IS NOT NULL) OR
    (product_id IS NULL AND configuration_id IS NULL AND gemstone_id IS NOT NULL)
  );
CREATE INDEX IF NOT EXISTS order_items_gemstone_idx
  ON fresh.order_items (gemstone_id) WHERE gemstone_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. SET products (a set of stones sold as one lot)
-- ---------------------------------------------------------------------------
ALTER TABLE fresh.products ALTER COLUMN jewellery_type_id DROP NOT NULL;

ALTER TABLE fresh.products DROP CONSTRAINT IF EXISTS products_status_ck;
ALTER TABLE fresh.products
  ADD CONSTRAINT products_status_ck
  CHECK (status IN ('DRAFT','ACTIVE','RESERVED','SOLD','ARCHIVED'));

ALTER TABLE fresh.products DROP CONSTRAINT IF EXISTS products_set_composition_ck;
ALTER TABLE fresh.products
  ADD CONSTRAINT products_set_composition_ck
  CHECK (kind <> 'SET' OR (setting_id IS NULL AND gemstone_id IS NULL));

-- SET is not jewellery: it has no jewellery type. Everything else keeps one.
ALTER TABLE fresh.products DROP CONSTRAINT IF EXISTS products_jewellery_type_ck;
ALTER TABLE fresh.products
  ADD CONSTRAINT products_jewellery_type_ck CHECK (
    (kind = 'SET' AND jewellery_type_id IS NULL) OR
    (kind <> 'SET' AND jewellery_type_id IS NOT NULL)
  );

ALTER TABLE fresh.products
  ADD COLUMN IF NOT EXISTS set_weight_ct numeric(8,3)
  CHECK (set_weight_ct IS NULL OR set_weight_ct > 0);
ALTER TABLE fresh.products
  ADD COLUMN IF NOT EXISTS set_pieces smallint
  CHECK (set_pieces IS NULL OR set_pieces > 0);

-- A set member is either a catalogued gemstone (gemstone_id) or an honestly
-- partial member row carrying only what the vendor published (weight/dims).
CREATE TABLE IF NOT EXISTS fresh.product_set_members (
  product_id bigint NOT NULL REFERENCES fresh.products(id) ON DELETE CASCADE,
  position   smallint NOT NULL CHECK (position > 0),
  gemstone_id bigint REFERENCES fresh.gemstones(id),
  weight_ct  numeric(8,3) CHECK (weight_ct IS NULL OR weight_ct > 0),
  length_mm  numeric(6,2),
  width_mm   numeric(6,2),
  depth_mm   numeric(6,2),
  note       text,
  PRIMARY KEY (product_id, position)
);
CREATE INDEX IF NOT EXISTS product_set_members_gemstone_idx
  ON fresh.product_set_members (gemstone_id) WHERE gemstone_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Pairs: total weight is observed, per-stone weight is not always
-- ---------------------------------------------------------------------------
ALTER TABLE fresh.gemstone_stones ALTER COLUMN weight_ct DROP NOT NULL;
ALTER TABLE fresh.gemstone_stones DROP CONSTRAINT IF EXISTS gemstone_stones_weight_ct_check;
ALTER TABLE fresh.gemstone_stones
  ADD CONSTRAINT gemstone_stones_weight_ct_check
  CHECK (weight_ct IS NULL OR weight_ct > 0);

-- ---------------------------------------------------------------------------
-- 4. Certificates without a number
-- ---------------------------------------------------------------------------
ALTER TABLE fresh.certificates ALTER COLUMN cert_no DROP NOT NULL;
ALTER TABLE fresh.certificates DROP CONSTRAINT IF EXISTS certificates_evidence_ck;
ALTER TABLE fresh.certificates
  ADD CONSTRAINT certificates_evidence_ck
  CHECK (cert_no IS NOT NULL OR url IS NOT NULL);

COMMIT;
