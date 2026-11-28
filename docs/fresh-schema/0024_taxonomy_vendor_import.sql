-- FRESH CLEAN SCHEMA — 0024 taxonomy for the vendor import
-- The Starlanka/Gemstock feed uses trade names (Blue Spinel, Paraiba,
-- Ethiopian Opal, …) that are not separate mineral varieties. The canonical
-- variety rows stay stable; aliases map the feed vocabulary onto them.
-- Two genuine varieties absent from the 86-row registry are added:
-- Opal (OPL, Single-Species) and Prehnite (PRE, Single-Species).
-- Additive to 0001–0023. Idempotent for re-application.

BEGIN;

CREATE TABLE IF NOT EXISTS fresh.gemstone_variety_aliases (
  alias      text PRIMARY KEY,
  variety_id bigint NOT NULL REFERENCES fresh.gemstone_varieties(id) ON DELETE CASCADE,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gemstone_variety_aliases_variety_idx
  ON fresh.gemstone_variety_aliases (variety_id);

INSERT INTO fresh.gemstone_varieties (name, slug, species, sort, family_id, code)
SELECT 'Opal', 'opal', 'Opal', 0, f.id, 'OPL'
FROM fresh.gemstone_families f WHERE f.code = 'SIN'
ON CONFLICT (slug) DO UPDATE SET
  family_id = EXCLUDED.family_id,
  code      = COALESCE(fresh.gemstone_varieties.code, EXCLUDED.code),
  species   = COALESCE(fresh.gemstone_varieties.species, EXCLUDED.species);

INSERT INTO fresh.gemstone_varieties (name, slug, species, sort, family_id, code)
SELECT 'Prehnite', 'prehnite', 'Prehnite', 0, f.id, 'PRE'
FROM fresh.gemstone_families f WHERE f.code = 'SIN'
ON CONFLICT (slug) DO UPDATE SET
  family_id = EXCLUDED.family_id,
  code      = COALESCE(fresh.gemstone_varieties.code, EXCLUDED.code),
  species   = COALESCE(fresh.gemstone_varieties.species, EXCLUDED.species);

-- Feed vocabulary -> canonical variety. Exact slug/code matches win before an
-- alias is consulted (resolveVariety), so these rows never override identity.
INSERT INTO fresh.gemstone_variety_aliases (alias, variety_id, note)
SELECT lower(v.alias), gv.id, v.note
FROM (VALUES
  ('bi-color tourmaline',    'TRM', 'feed trade name; colour is an attribute'),
  ('bi-colour tourmaline',   'TRM', 'feed trade name; colour is an attribute'),
  ('blue spinel',            'SPN', 'feed trade name; colour is an attribute'),
  ('grey spinel',            'SPN', 'feed trade name; colour is an attribute'),
  ('mahenge spinel',         'SPN', 'feed trade name'),
  ('pink spinel',            'SPN', 'feed trade name; colour is an attribute'),
  ('red spinel',             'SPN', 'feed trade name; colour is an attribute'),
  ('cobalt blue spinel',     'CSP', 'feed trade name for cobalt spinel'),
  ('blue zircon',            'ZIR', 'feed trade name; colour is an attribute'),
  ('brown zircon',           'ZIR', 'feed trade name; colour is an attribute'),
  ('orange zircon',          'ZIR', 'feed trade name; colour is an attribute'),
  ('pink zircon',            'ZIR', 'feed trade name; colour is an attribute'),
  ('yellow zircon',          'ZIR', 'feed trade name; colour is an attribute'),
  ('cat''s eye',             'CEC', 'feed trade name'),
  ('cat’s eye',              'CEC', 'feed trade name'),
  ('paraiba',                'PRB', 'feed trade name'),
  ('paraíba',                'PRB', 'feed trade name'),
  ('cuprian tourmaline',     'PRB', 'feed trade name for copper-bearing tourmaline'),
  ('indicolite',             'TRM', 'feed trade name; colour is an attribute'),
  ('lagoon',                 'TRM', 'feed trade name; colour is an attribute'),
  ('mint tourmaline',        'TRM', 'feed trade name; colour is an attribute'),
  ('watermelon',             'TRM', 'feed trade name; colour is an attribute'),
  ('ethiopian opal',         'OPL', 'feed origin/trade name'),
  ('black opal',             'BOP', 'feed trade name'),
  ('fire opal',              'FOP', 'feed trade name'),
  ('white opal',             'WOP', 'feed trade name'),
  ('crystal opal',           'CJO', 'feed trade name'),
  ('boulder opal',           'BIP', 'feed trade name'),
  ('freshwater',             'PRL', 'feed pearl type'),
  ('south sea',              'PRL', 'feed pearl type'),
  ('grossular',              'GRS', 'feed short name for grossular garnet'),
  ('hessonite',              'HES', 'feed short name for hessonite garnet'),
  ('malaya',                 'MLG', 'feed short name for malaya garnet'),
  ('rhodolite',              'RHO', 'feed short name for rhodolite garnet'),
  ('spessartine',            'SPS', 'feed short name for spessartite garnet'),
  ('sphene',                 'SPH', 'feed short name for sphene/titanite'),
  ('tsavorite',              'TSV', 'feed short name for tsavorite garnet'),
  ('demantoid',              'DEM', 'feed short name for demantoid garnet'),
  ('umbalite',               'GRN', 'feed trade name; treated as garnet, not a separate variety'),
  ('color change garnet',    'GRN', 'feed trade name; colour-change is an attribute'),
  ('colour change garnet',   'GRN', 'feed trade name; colour-change is an attribute')
) AS v(alias, code, note)
JOIN fresh.gemstone_varieties gv ON gv.code = v.code
ON CONFLICT (alias) DO UPDATE SET
  variety_id = EXCLUDED.variety_id,
  note       = EXCLUDED.note;

COMMIT;
