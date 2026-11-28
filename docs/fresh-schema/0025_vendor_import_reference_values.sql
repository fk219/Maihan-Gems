-- FRESH CLEAN SCHEMA — 0025 vendor-import reference values
-- The Starlanka/Gemstock feed uses a small number of observed values that are
-- absent from the original reference seed. They are real, observed vocabulary,
-- not inferred attributes:
--   colours: Sky Blue, Multi Colour
--   origins: Tahiti, Zambia, Philippines
--   treatment: Oil (the feed's "OIL" code; distinct from Oil-Filled)
--   variety alias: Rubellite -> Rubellite Tourmaline (RBT)
-- Additive to 0001–0024. Idempotent for re-application.

BEGIN;

INSERT INTO fresh.gemstone_colours (name, slug, sort) VALUES
  ('Sky Blue', 'sky-blue', 0),
  ('Multi Colour', 'multi-colour', 0)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO fresh.gemstone_origins (name, slug, sort) VALUES
  ('Tahiti', 'tahiti', 0),
  ('Zambia', 'zambia', 0),
  ('Philippines', 'philippines', 0)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO fresh.treatments (code, name, sort) VALUES
  ('OIL', 'Oil', 0)
ON CONFLICT (code) DO NOTHING;

INSERT INTO fresh.gemstone_variety_aliases (alias, variety_id, note)
SELECT 'rubellite', id, 'feed short name for rubellite tourmaline'
FROM fresh.gemstone_varieties WHERE code = 'RBT'
ON CONFLICT (alias) DO UPDATE SET
  variety_id = EXCLUDED.variety_id,
  note       = EXCLUDED.note;

COMMIT;
