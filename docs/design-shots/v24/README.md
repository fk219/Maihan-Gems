# v24 editorial: the measured reference, the system, the converted routes

The storefront now uses the reference's editorial proportion: a 1200 text
column, a 1390 media band, 24 px gutters, square photography, a 675 px split
band, a 7:5 two-up and a 112 px band rhythm. The homepage hero and the site
header are untouched.

Everything below is measured on the production build (`next start`,
`DATABASE_URL` unset) at 320, 390, 768 and 1440. The reference measurements and
their provenance are in `docs/REFERENCE_TIFFANY.md`; the probe scripts are in
`apps/web/scripts/v24-*`.

---

## 1. The reference and what we built, side by side

All values in px. "Reference" is `tiffany.ae` at 1440 unless marked `.com`
(see the reference document's provenance table). "Ours" is
`layout-measurements.json`, taken from the built page at 1440.

| Element | Reference | Ours | Note |
|---|---|---|---|
| Text column | **1200** | **1200** | `.mp-masthead`, section heads, prose |
| Media / listing band | **1390–1392** | **1390** | band and record grid share one wide measure |
| Page margin at 1440 | **24** (PLP) | **25** | `--ed-margin: clamp(16px, 1.7vw, 25px)` |
| Gutter | **24** | **24** | `--ed-gutter` |
| Band rhythm | **24 / 87 / 112** | **24 / 112** | 24 only when two picture bands meet |
| Listing grid | **3 columns, 448** | **3 columns, 447** | 24 gutter, 1390 total |
| Card media | **1:1** | **1:1** | 447 × 447 |
| Card height | **608** (.com) | **527–560** | ours carries fewer text lines |
| Split band | **1440 × 675** | **1440 × 675** | |
| Split band media | **720 × 675** | **720 × 675** | 16:15 |
| Category strip | **1390, 6 × 208** | **1390, 6 × 212** | 24 gutter |
| Two-up media | **554 × 396 (7:5)** | **588 × 420 (7:5)** | |
| Display H1 | **52 / 57.2, w325, −2.08** | **52 / 56.16, w500, −2.08** | Montserrat vs the reference serif |
| Section H2 | **32** | **34** | `--ed-fs-h2` max |
| Body | **14 / 24** | **16.56 / 28.15** | our body step is larger by brand |
| Label | **11 / 16, w600, +0.88** | **11 / 15.4, w700, +1.54** | our label tracking is wider by brand |
| Card name | **13 / 20** (name), **16 / 24** (brand) | **15.12 / 20.41, w500** | one name line, one fact line |
| Motion | **0.2–0.3 s, ease** | **220 ms, one easing family** | state feedback only |

### Band rhythm on the homepage, reference against ours

| Reference band (1440) | Height | Ours (1440) | Height |
|---|---|---|---|
| Hero (video) | 810 | Hero (unchanged, one photograph) | 916 |
| Product slider 5-up | 468 | Variety strip 6-up | 788 |
| Slider CTA row | 62 | Split band ("A record, not a listing.") | 675 |
| Category 3-up | 497 | Loose-stone 3-up | 1007 |
| Split band | 675 | Two-up ("Finished at the bench.") | 1002 |
| Category 6-up | 324 | Ink split band ("Design it stone first.") | 675 |
| Split band | 675 | Three stages | 539 |
| Two-up | 643 | Split band ("Where was this stone mined?") | 675 |
| Newsletter | 284 | Closing invitation | 371 |

The reference's sequence is picture → picture → full-bleed → category →
full-bleed → two-up. Ours is picture → full-bleed → picture grid → two-up →
full-bleed → text → full-bleed → close. It keeps the reference's alternation
and its two full-bleed photographic moments, but the hero is fixed by the
brief, so the first band starts from the strip rather than from a product
slider.

The 24 px pairing is real: the strip section ends 24 px above the first
full-bleed band (`--ed-tight`), exactly as the reference's 3-up band meets its
first split band. Every other interval is 112 px, against the reference's
87–112.

---

## 2. The system

`apps/web/src/styles/editorial-v24.css` (tokens only, inside the token scan):

| Group | Values |
|---|---|
| Widths | `--ed-max: 1200px`, `--ed-wide-max: 1390px`, margin `16→25`, gutter `8→24` |
| Rhythm | `--ed-band: 56→112`, `--ed-block: 40→64`, `--ed-tight: 24` |
| Type | display `34→52`, H2 `24→34`, H3 `18→21`, body `14→15`, fact `13.5`, label `11` |
| Tracking | display `-0.04em`, label `+0.14em`, meta `+0.02em` |
| Ratio | listing `1:1`, pair `7:5`, band `16:15` |
| Shape | `--ed-r-square: 0` (the one radius token) |
| Motion | `220ms` state, `420ms` band, one cubic-bezier |
| Colour | the brand's paper, ink, navy and gold; the reference's chip ground |

Components (`apps/web/src/components/system/editorial/`):

- **`EditorialBand`** — 50/50 split, media first in the DOM, `reverse` only
  changes the column, optional facts, actions and a solid caption bar.
- **`EditorialPair`** — two 7:5 plates, one anchor each, one honesty line.
- **`EditorialStrip`** — six / four / three / two square destinations with a
  label and a real count.
- **`PageShell editorial`** — the same frame re-cut: flat paper, a three-track
  grid (margin / 1200 / margin) and `.ed-bleed` for a full-width band. No
  `100vw`, so the scrollbar cannot open a horizontal scroll.
- **The magazine card** — the existing `RecordCard` re-cut under the editorial
  scope: 1:1 media, no box, one kind line, one name, one fact line, one price.
  The "View the record" line is removed; hover is a 1 px underline.

The reference governs layout and proportion only. Colour, Montserrat/Manrope,
and the gold gradient stay ours.

---

## 3. Routes converted

| Route | What changed | Height 1440 |
|---|---|---|
| `/` below the hero | 9 old sections replaced by strip → band → 3-up → two-up → ink band → stages → band → close; hero untouched | 7155 |
| `/gemstones` (+ `/varieties`) | editorial masthead, lead band, family cards (1:1, real variety plates), wide explorer | 7196 |
| `/jewellery` | editorial masthead, two-up rooms, lead band, 2-up pairs, settings grid | 6022 |
| `/[varietySlug]` | editorial masthead, family band from the shared plate map, wide explorer | 3521 |
| `/[varietySlug]-pairs` | editorial masthead, pair band, wide grid | 1398* |
| `/[varietySlug]-rings` | editorial masthead, ring band, wide grid | 1398* |
| `/colour/[colourSlug]` | editorial masthead, hue band, wide explorer | 3522 |
| `/search` | editorial masthead, square search field, lead band on first arrival, wide results | 2343 |
| `/settings` | editorial masthead, 3-up setting strip (anchors preserved), 2-up grid | 3327 |
| `/products/[productSlug]` | editorial frame, H1 step, 1:1 hero media, wide related grid | 4906 |
| `/settings/[settingSku]` | editorial frame and hero | 3883 |

\* The two variety listing routes resolve their taxonomy through the database.
With `DATABASE_URL` unset they render their honest "variety not found" state,
so the listing body is **not measured** in this environment. The conversion is
in the source; the screenshot shows the state the build can actually produce.

---

## 4. Gates

| Gate | Result |
|---|---|
| `pnpm --filter @maihan/web run typecheck` | **0** (exit 0) |
| `pnpm --filter @maihan/web run build`, `DATABASE_URL` unset | **0** (exit 0) |
| `pnpm --filter @maihan/web run test` | **645 passed / 21 skipped** (66 files passed, 2 skipped) |
| `node scripts/check-slop.mjs` | **clean** |
| `node apps/web/scripts/v21-token-scan.mjs` (scope now includes `editorial-v24.css`) | **clean**, 0 hits |
| axe WCAG 2.0/2.1/2.2 A+AA, 11 routes × 4 widths | **0 nodes** (44/44 clean) |
| Horizontal overflow, same 44 | **0 px** |
| Editorial primitives clipped by the shell, same 44 | **0** |
| Console / page errors, same 44 | **0** |
| Home initial JS | **173.1 KB gzip** vs **173.0** at the pre-v24 commit |
| Home page chunk | **3.796 KB → 3.796 KB (0.000)** |
| Keyboard: first 14 tab stops on 5 routes | **14/14 with a visible focus indicator** |
| Reduced motion, 5 routes | transitions **0.01 ms**, 0 hidden reveals, all text present |
| Internal destinations on the 9 reachable converted routes | **83 checked, 0 failing** (200s; 0 hash misses) |

### The 0.1 KB, stated exactly

The home's own page chunk is byte-identical (3.796 KB). The +0.1 KB is in the
layout / webpack / error chunks and is the module-map entry for the new
stylesheet, not a client component: no `'use client'` module was added or
removed on the home route. Full per-chunk diff:

| Chunk | Before | After | Delta |
|---|---:|---:|---:|
| `app/(storefront)/page` | 3.796 | 3.796 | **0.000** |
| shared `2408 / 2570 / 4691 / 5653 / 930 / dc99267f` | unchanged | unchanged | **0.000** |
| `app/(storefront)/layout` | 4.356 | 4.367 | +0.011 |
| `webpack` | 2.120 | 2.130 | +0.010 |
| `app/layout` | 2.790 | 2.795 | +0.005 |
| `app/(storefront)/error` | 0.947 | 0.949 | +0.002 |
| `app/(storefront)/loading` | 0.168 | 0.167 | −0.001 |

If a strict 0.0 is required, the only way to reach it is to merge the new
stylesheet into an existing imported file, which would bury a 1,300-line layer
inside a 77 KB file. That trade was not made.

One test run before the final one hit a 300 s timeout in an unrelated suite
(638 passed, 1 error); the clean rerun reported the baseline 645 / 21. The
timeout is recorded here rather than hidden.

---

## 5. Screenshots

`docs/design-shots/v24/` — for every changed route:

- `<route>-390.jpg`, `<route>-768.jpg`, `<route>-1440.jpg` — full page, JPEG q86
  (PNG full-pages were 60 MB; JPEG is 15 MB for the same evidence).
- `<route>-390-fold.jpg`, `<route>-1440-fold.jpg` — the first viewport, where
  the untouched header is captured correctly. In a full-page capture an
  absolute header is painted at the top of the long image and looks clipped;
  the fold shot is the reference for the header.
- `audit.json` — 44 rows: status, overflow, clipped primitives, axe nodes,
  console errors, H1, page height, screenshot path.
- `layout-measurements.json` — the values in §1.
- `initial-js-before.json`, `initial-js.json` — the JS gate.
- `link-check.json` — 83 internal destinations and their status.

The demo badge and the concierge launcher are fixed chrome. In a full-page
capture they appear at their viewport position, which can fall over mid-page
content; that is a capture artefact, not a layout collision.

---

## 6. Deliberate divergences

| Reference | Ours |
|---|---|
| 3-up PLP card 448 with brand + name + price | 447 with kind + name + one fact + price, because our records carry evidence, not brand lines |
| Second image on hover | One image per record, because that is what the record holds |
| Video hero | The existing hero is frozen by the brief |
| Full-bleed PLP toolbar | Toolbar and grid share the 1390 band; section heads stay at 1200 |
| Serif display | Montserrat 500 at the same size and tracking |

The two `[varietySlug]-pairs` / `-rings` bodies need a database in this
environment; the PDP's interactive gallery and buy panel keep their existing
component styling (the editorial frame, type and related grid are applied
around them). Fixture records reuse photographs across records; that is data,
not layout, and no photograph was reassigned to make a card look better.

---

## 7. Re-run

```
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build          # DATABASE_URL unset
pnpm --filter @maihan/web run test
node scripts/check-slop.mjs
node apps/web/scripts/v21-token-scan.mjs
# next start -p 3240, then
node apps/web/scripts/v24-editorial-audit.mjs
node apps/web/scripts/v24-layout-measure.mjs
node apps/web/scripts/v24-initial-js.mjs
node apps/web/scripts/v24-motion-focus.mjs
node apps/web/scripts/v24-link-check.mjs
```
