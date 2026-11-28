-- Independent post-commit verification for the Starlanka/Gemstock first load.
-- Run against the same DATABASE_URL after `import:vendors --apply`.
-- Any mismatch raises and aborts; this script never writes.
DO $$
DECLARE
  v_starlanka bigint;
  v_gemstock bigint;
  n_gems bigint;
  n_products bigint;
  n_singles bigint;
  n_pairs bigint;
  n_sets bigint;
  n_ready bigint;
  n_members bigint;
  n_approved bigint;
  n_rejected bigint;
  n_bad_sold bigint;
  n_bad_draft bigint;
  n_null_variety bigint;
  n_null_vendor bigint;
  n_bad_set_type bigint;
  n_bad_ready bigint;
  n_price_history bigint;
BEGIN
  SELECT id INTO v_starlanka FROM fresh.vendors WHERE lower(name) = 'starlanka';
  SELECT id INTO v_gemstock FROM fresh.vendors WHERE lower(name) = 'gemstock';
  IF v_starlanka IS NULL OR v_gemstock IS NULL THEN
    RAISE EXCEPTION 'expected two vendors (Starlanka, Gemstock)';
  END IF;

  SELECT count(*) INTO n_gems FROM fresh.gemstones;
  SELECT count(*) INTO n_products FROM fresh.products;
  SELECT count(*) INTO n_singles FROM fresh.gemstones WHERE kind = 'SINGLE';
  SELECT count(*) INTO n_pairs FROM fresh.gemstones WHERE kind = 'PAIR';
  SELECT count(*) INTO n_sets FROM fresh.products WHERE kind = 'SET';
  SELECT count(*) INTO n_ready FROM fresh.products WHERE kind = 'READY_MADE';
  SELECT count(*) INTO n_members FROM fresh.product_set_members;
  SELECT count(*) INTO n_approved FROM fresh.vendor_submissions WHERE status = 'APPROVED';
  SELECT count(*) INTO n_rejected FROM fresh.vendor_submissions WHERE status = 'REJECTED';
  SELECT count(*) INTO n_bad_sold FROM (
    SELECT id FROM fresh.gemstones WHERE status = 'SOLD' AND quantity <> 0
    UNION ALL SELECT id FROM fresh.products WHERE status = 'SOLD' AND quantity <> 0
  ) bad;
  SELECT count(*) INTO n_bad_draft FROM (
    SELECT id FROM fresh.gemstones WHERE status = 'DRAFT' AND quantity <> 1
    UNION ALL SELECT id FROM fresh.products WHERE status = 'DRAFT' AND quantity <> 1
  ) bad;
  SELECT count(*) INTO n_null_variety FROM fresh.gemstones WHERE variety_id IS NULL;
  SELECT count(*) INTO n_null_vendor FROM fresh.gemstones WHERE vendor_id IS NULL;
  SELECT count(*) INTO n_bad_set_type FROM fresh.products WHERE kind = 'SET' AND jewellery_type_id IS NOT NULL;
  SELECT count(*) INTO n_bad_ready FROM fresh.products
    WHERE kind = 'READY_MADE' AND (jewellery_type_id IS NULL OR setting_id IS NOT NULL OR gemstone_id IS NOT NULL);
  SELECT count(*) INTO n_price_history FROM fresh.price_history;

  IF n_gems <> 7756 THEN RAISE EXCEPTION 'gemstones: expected 7756, got %', n_gems; END IF;
  IF n_products <> 285 THEN RAISE EXCEPTION 'products: expected 285, got %', n_products; END IF;
  IF n_singles <> 6893 THEN RAISE EXCEPTION 'singles: expected 6893, got %', n_singles; END IF;
  IF n_pairs <> 863 THEN RAISE EXCEPTION 'pairs: expected 863, got %', n_pairs; END IF;
  IF n_sets <> 277 THEN RAISE EXCEPTION 'sets: expected 277, got %', n_sets; END IF;
  IF n_ready <> 8 THEN RAISE EXCEPTION 'ready-made: expected 8, got %', n_ready; END IF;
  IF n_members <> 774 THEN RAISE EXCEPTION 'set members: expected 774, got %', n_members; END IF;
  IF n_approved <> 8041 THEN RAISE EXCEPTION 'approved submissions: expected 8041, got %', n_approved; END IF;
  IF n_rejected <> 3 THEN RAISE EXCEPTION 'rejected submissions: expected 3, got %', n_rejected; END IF;
  IF n_bad_sold <> 0 THEN RAISE EXCEPTION 'sold rows with non-zero quantity: %', n_bad_sold; END IF;
  IF n_bad_draft <> 0 THEN RAISE EXCEPTION 'draft rows with quantity <> 1: %', n_bad_draft; END IF;
  IF n_null_variety <> 0 THEN RAISE EXCEPTION 'gemstones with null variety: %', n_null_variety; END IF;
  IF n_null_vendor <> 0 THEN RAISE EXCEPTION 'gemstones with null vendor: %', n_null_vendor; END IF;
  IF n_bad_set_type <> 0 THEN RAISE EXCEPTION 'sets with a jewellery type: %', n_bad_set_type; END IF;
  IF n_bad_ready <> 0 THEN RAISE EXCEPTION 'invalid ready-made composition: %', n_bad_ready; END IF;
  IF n_price_history <> 7540 THEN RAISE EXCEPTION 'price history: expected 7540, got %', n_price_history; END IF;

  IF (SELECT count(*) FROM fresh.gemstones WHERE vendor_id = v_starlanka) <> 5301 THEN
    RAISE EXCEPTION 'Starlanka gemstones: expected 5301';
  END IF;
  IF (SELECT count(*) FROM fresh.products WHERE vendor_id = v_starlanka) <> 0 THEN
    RAISE EXCEPTION 'Starlanka products: expected 0';
  END IF;
  IF (SELECT count(*) FROM fresh.gemstones WHERE vendor_id = v_gemstock) <> 2455 THEN
    RAISE EXCEPTION 'Gemstock gemstones: expected 2455';
  END IF;
  IF (SELECT count(*) FROM fresh.products WHERE vendor_id = v_gemstock) <> 285 THEN
    RAISE EXCEPTION 'Gemstock products: expected 285';
  END IF;

  IF (SELECT count(*) FROM fresh.gemstones WHERE status = 'DRAFT') +
     (SELECT count(*) FROM fresh.products WHERE status = 'DRAFT') <> 6384 THEN
    RAISE EXCEPTION 'in-stock rows: expected 6384';
  END IF;
  IF (SELECT count(*) FROM fresh.gemstones WHERE status = 'SOLD') +
     (SELECT count(*) FROM fresh.products WHERE status = 'SOLD') <> 1657 THEN
    RAISE EXCEPTION 'sold rows: expected 1657';
  END IF;

  IF (SELECT array_agg(vendor_ref ORDER BY vendor_ref) FROM fresh.vendor_submissions WHERE status = 'REJECTED')
     <> ARRAY['GS-8304','SL-PA1687','SL-ST2287']::text[] THEN
    RAISE EXCEPTION 'rejected refs are not the expected three';
  END IF;
  IF EXISTS (
    SELECT 1 FROM fresh.gemstones WHERE vendor_ref IN ('GS-8304','SL-PA1687','SL-ST2287')
    UNION ALL
    SELECT 1 FROM fresh.products WHERE vendor_ref IN ('GS-8304','SL-PA1687','SL-ST2287')
  ) THEN
    RAISE EXCEPTION 'a rejected record leaked into the catalogue';
  END IF;

  IF EXISTS (SELECT 1 FROM fresh.gemstones WHERE ref !~ '^[GP]-') THEN
    RAISE EXCEPTION 'gemstone refs do not match G-/P-';
  END IF;
  IF EXISTS (SELECT 1 FROM fresh.products WHERE ref !~ '^(J|T)-') THEN
    RAISE EXCEPTION 'product refs do not match J-/T-';
  END IF;

  RAISE NOTICE 'first-load verification PASS';
END $$;
