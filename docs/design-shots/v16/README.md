# v16 page theme: one card, one hero, one hand on every screen

The canonical record card, the dedicated record hero, and the page shells that
make every converted route read as one site. Measured on the production build
(`next start`, `DATABASE_URL` empty) at 320, 390, 768 and 1440.

The client brief for this phase: one premium card used everywhere, a dedicated
hero on every record page, rounded corners, the gold gradient as material,
Montserrat for names and Manrope for data, tabular numerals.

---

## 1. What was built

| Surface | File | Role |
|---|---|---|
| Tokens + page theme | `apps/web/src/styles/maihan-pages.css` | Every colour, radius, shadow, duration, type size and spacing step. Nothing in a converted page declares one of its own. |
| `PageShell` | `components/system/PageShell.tsx` | Paper stage, 1280 max width, 20/32/48 gutters, one 28 px plate, one block rhythm (48/64/96). |
| `PageMasthead` + `PageCrumbs` | `components/system/PageMasthead.tsx` | The only page-opening pattern: breadcrumb, eyebrow, H1, one-line description, optional action, optional fact row. |
| `SectionHeader` | `components/system/SectionHeader.tsx` | The in-page section pattern: optional eyebrow, H2, optional line, optional action, one grid. |
| `RecordCard` | `components/system/RecordCard.tsx` | The one card. Gemstone, pair, setting, piece. |
| `RecordHero` | `components/system/RecordHero.tsx` | The dedicated record hero. Gallery or photograph, identity column, one gold action. |
| `EmptyState` / `ErrorState` | `components/system/*.tsx` | One of each. No page writes its own. |
| `CardSkeleton` / `CardSkeletonGrid` / `PageSkeleton` | `components/system/Skeleton.tsx` | The loading surface; the bones are Skullet's, the frame is the card's. |
| Record mappers | `components/system/record-view.ts` | One place that turns a record into card fields, so the same record reads the same everywhere. |

---

## 2. The card, as built

```
.mh-card → .mp-card                      20 px radius, 4 px mount
  .mp-card__link                         one anchor covers the whole card
    .mp-card__media                      aspect-ratio 4 / 5, 16 px radius
      img | .mp-card__plate              photograph, or the composed light plate
      .mp-card__noimage                  "No photograph on file" (visible)
      .mp-card__badge                    optional status chip, solid navy
    .mp-card__body
      .mp-card__kind                     gold label, 10/700/0.12em
      .mp-card__name                     Montserrat 600, 15.5 → 16 px, one line
      .mp-card__facts                    Manrope 14 px, tabular, 2 lines max
      .mp-card__foot                     price (700, tabular) or evidence chip
      .mp-card__action                   "View the record →" inside the anchor
```

- **Geometry is concentric by construction.** 20 px tray, 4 px mount, 16 px
  image; the two arcs share a centre.
- **One anchor, one tab stop, one destination.** No nested link, no nested
  button. Per-record tools (save, compare, remove) sit *under* the card in
  `.mp-card-tools`, never inside it.
- **Hover** is `translateY(-2px)` and a softer shadow. No scale, no image
  zoom. **Focus-visible** paints the shared 2 px ring in dark gold ink
  (`#6F5310`, 7.07:1 on the plate) at 3 px offset.
- **No photograph** renders the composed plate: one key light, one faceted
  silhouette, one rim line, and the visible caption. It never borrows a
  sibling's image and never uses a stock stand-in.
- **Rail or grid:** `.mp-rail` is a 78 vw snap rail on a phone and becomes the
  1/2/3-column grid at 768/1024; `.mp-grid` is the plain 1/2/3 grid. Same card
  in both.
- **Honesty:** a price the record does not carry is omitted rather than
  guessed. Evidence chips print the report number, or the record's own
  availability (`In the vault`, `On memo`, `Reserved`).

### The card state sheet

`card-default-{390,1440}.png`, `card-hover-*`, `card-focus-first-*`,
`card-badge-*`, `card-no-image-*`, rendered from one live catalogue record on
`/card-preview` (noindex). The focus shot is a padded clip because the ring is
painted outside the card's box.

---

## 3. The hero, as built

```
.mp-hero-scope
  .mp-crumbs                    breadcrumb above the plate
  .mp-hero                      28 px plate, gradient hairline
    .mp-hero__media             4:5 photograph, or the record gallery
    .mp-hero__body
      .mp-eyebrow               kind, in muted ink (not gold)
      h1.mp-h1                  the record name, one per page
      .mp-lede                  the record's own description
      .mp-hero__facts           dl: carat / origin / treatment / shape / clarity / reference
      .mp-hero__evidence        neutral chip, report number or attachment rule
      .mp-hero__panel           the interactive buy block (price + actions)
      .mp-hero__actions         or a link pair when there is no panel
```

- Split at 1024; the photograph sits above the identity below that. The
  gallery fills the media column so no dead column is left under a short
  stage.
- **Gold appears once:** the primary action. The plate hairline is material;
  the eyebrow and the evidence chip are ink.
- On `/products/[productSlug]` and `/settings/[settingSku]` the price and the
  interactive controls are rendered by the existing client component *inside*
  the hero (`panel`), so price and actions are never printed twice.
- `/product/[slug]` is a 308 redirect to `/products/[slug]`, so it lands on the
  same hero.

---

## 4. Routes converted

| Route | Shells | Card | Notes |
|---|---|---|---|
| `/` | own section plates (28 px) + paper stage | `RecordCard` in Varieties rail, Collection, Jewellery | The full-bleed hero and the section rhythm are locked by v15; see §6. |
| `/gemstones` | `PageShell`, `PageMasthead`, `SectionHeader` | `RecordCard` + `CollectionExplorer` | `CollectionExplorer`'s empty state is the shared `EmptyState`. |
| `/varieties` | same + overlay header shelf | same | Header is absolute on this path (see §6). |
| `/jewellery` | `PageShell`, `PageMasthead`, `SectionHeader` | `RecordCard` (pairs, settings) + `.mp-taxon` rooms | The fabricated demo cards were removed; rooms are links, not priced records. |
| `/varieties/[varietySlug]` | `PageShell`, `PageMasthead` | `RecordCard` via explorer | |
| `/colour/[colourSlug]` | `PageShell`, `PageMasthead` | `RecordCard` via explorer | |
| `/[varietySlug]-pairs` | `PageShell`, `PageMasthead` | `RecordCard` | Shared `EmptyState`, existing `Pagination`. |
| `/[varietySlug]-rings` | `PageShell`, `PageMasthead` | `RecordCard` | |
| `/search` | `PageShell`, `PageMasthead`, `.mp-pagehead` | `RecordCard` | Shared `.mp-search` field. |
| `/favorites` | `PageShell`, `PageMasthead` | `RecordCard` + `CardSkeletonGrid` | Shared `EmptyState`; remove control under the card. |
| `/compare` | `PageShell`, `PageMasthead`, `SectionHeader` | — (table) | `mp-panel` + `mp-table`; the comparison is a table by nature. |
| `/products/[productSlug]` | `PageShell`, `RecordHero`, `SectionHeader` | `RecordCard` (related) | Gallery + buy panel inside the hero. |
| `/product/[slug]` | redirect | — | 308 to the canonical PDP. |
| `/settings/[settingSku]` | `PageShell`, `RecordHero` | — | Gallery + settings panel inside the hero. |
| `/card-preview` | `PageShell`, `PageMasthead`, `SectionHeader` | `RecordCard` + `RecordHero` | The living spec; noindex, unlinked. |

### Theme conformance

| Route | PageShell | PageMasthead | SectionHeader | RecordCard | RecordHero | Shared states |
|---|---|---|---|---|---|---|
| `/` | — (deviation, §6) | — (the hero is the opening) | — (section headings) | ✓ | — | — |
| `/gemstones` | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| `/varieties` | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| `/jewellery` | ✓ | ✓ | ✓ | ✓ | — | — |
| `/varieties/[slug]` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/colour/[slug]` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/[variety]-pairs` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/[variety]-rings` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/search` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/favorites` | ✓ | ✓ | — | ✓ | — | ✓ |
| `/compare` | ✓ | ✓ | ✓ | — (table) | — | ✓ |
| `/products/[slug]` | ✓ | — (hero carries the H1) | ✓ | ✓ | ✓ | — |
| `/settings/[sku]` | ✓ | — (hero carries the H1) | — | — | ✓ | — |

---

## 5. Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | **0 errors** |
| Build, `DATABASE_URL` empty | **exit 0** |
| Tests (`vitest run`) | **618 passed / 21 skipped** |
| `node scripts/check-slop.mjs` | **clean** |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** across 14 routes × 320/390/768/1440 (56 page loads) |
| Horizontal overflow | **0 px** at every width |
| Clipped layout containers | **0** (hero body, media, card, masthead, section, state — content wider than box with no scroll container) |
| Card media ratio | **0 off-ratio**; every visible card image is 4:5 |
| Broken images | **0** |
| Console errors | **0** |
| Focus ring | 2 px dark gold ink (`#6F5310`), 3 px offset, reached by keyboard on both cards (measured, not asserted) |
| Home initial JS | **172.2 KB gzip** (build-manifest method; no client component added) |
| Product-page initial JS | **183.8 KB gzip** ≤ 190 (PASS) |
| Category-page initial JS | **182.9 KB gzip** > 170 (FAIL, pre-existing — see §6) |

Known conditions, stated rather than hidden:

- **The category budget was already over.** `/[varietySlug]` is 182.9 KB
  against the SoT's 170 KB. The route's client payload is the existing
  `CollectionExplorer` plus the framework; this phase added no client
  component (`RecordCard`, `RecordHero`, `PageShell`, `PageMasthead`,
  `SectionHeader`, the states and the mappers have no `'use client'`). Fixing
  it needs the explorer split or deferred, which is a Phase 2 change, not a
  presentation one.
- **axe reports "incomplete", not violations, over gradients.** The gallery
  and the gold hairline are CSS gradients; axe cannot resolve them. The
  measured design tokens used here were checked with the contrast formula
  (ink 17.11:1, muted 6.32:1, gold ink 7.07:1 on `#FFFDF8`).
- **The demo badge is fixed at the bottom of the viewport** and covers the
  lowest ~120 px of a phone screen. It is a required, pre-existing notice; it
  is visible in every full-page capture and was hidden only for the card
  element shots.

### Capture notes

The full-page captures stabilise the page the way v15 parked its marquee, and
the shipped page keeps every behaviour:

1. Lazy images below the fold are forced eager and awaited, so a shot never
   shows a plate the live page fills.
2. The `100svh` hero is pinned to the live viewport height (844 / 900) before
   the tall frame is set, because a tall frame would otherwise stretch the hero
   to the whole document.
3. The variety band's loop is stopped at its start position.
4. The page is scrolled through once so every composited image layer paints,
   then captured in one full-height frame. Without this pass, Chromium leaves
   some below-the-fold image layers unpainted in a very tall frame (the same
   compositing limitation v15 recorded).

The fixed demo notice is pinned to the first screen's bottom for the same
reason.

---

## 6. Deliberate deviations

1. **The homepage does not use `PageShell`.** Its full-bleed hero and its
   section rhythm are locked by the v15 evidence and the brief's "hero
   unchanged" rule. It uses the canonical card in all three card sections, the
   same 28 px plate, the same paper stage, the same tokens and the same type
   roles. Wrapping it in a plate would contradict the locked composition.
2. **`/varieties` and `/jewellery` reserve a dark header shelf.** The
   storefront navbar is `position: absolute` on `/`, `/varieties`,
   `/jewellery`, `/settings` and `/design-your-own`, and it is not ours to
   change. `PageShell overlayHeader` reserves the header's measured height
   (200 px on a phone, 184 px above 768) and paints the stage the white chrome
   needs; the paper plate begins below it.
3. **The record pages have no `PageMasthead`.** `RecordHero` carries the
   breadcrumb and the single `<h1>`; a second masthead would print the record
   name twice and add a second eyebrow.
4. **`/compare` is a table, not cards.** A comparison exists to be read across
   rows. It uses the same plate, panel, type and tokens.
5. **The PDP/setting price lives in the buy panel inside the hero.** The panel
   already prints price, stock and SKU from the client component; passing a
   second price to the hero would duplicate it.
6. **The card name is one line with an ellipsis.** Record names that embed the
   carat (e.g. "1.31 ct Violetish Blue Tanzanite") truncate on a 320 card; the
   full name is on the record page and in the card's accessible name.

---

## 7. What remains for Phase 2

**Closed in v17** — see `docs/design-shots/v17/README.md`. The five routes below
were converted onto the shells and the legacy card was deleted; the table is
kept as the record of what v16 left open.

Routes still on the old card or without the shells:

| Route | What remains |
|---|---|
| `/settings` | index still renders the old `ProductCard` and its own dark hero; needs `PageShell` + `PageMasthead` + `RecordCard`. |
| `/pairs` | `MatchedPairsClient` renders the old card. |
| `/shop` | `ShopKindTabs` renders the old card. |
| `/browse` | already uses `CollectionExplorer` (so the new card), but keeps its own header; needs `PageShell` + `PageMasthead`. |
| `/design-your-own` | page composes the old card; needs the shells and the card. |
| `/settings/[settingSku]` | detail is converted; the index must follow so the journey is consistent. |

Also for Phase 2: retire `components/mgh/ProductCard.tsx` once those four
consumers are gone; it is the last surface that is not the canonical card.

---

## 8. Reproduce

```bash
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build            # DATABASE_URL unset
pnpm exec next start -p 3216                   # DATABASE_URL unset

BASE_URL=http://localhost:3216 node apps/web/scripts/v16-page-audit.mjs
node scripts/check-slop.mjs
pnpm --filter @maihan/web run test
pnpm --filter @maihan/web run check:budgets
```

`v16-page-audit.mjs` writes every screenshot in this folder, `audit.json`
(per route × width: axe, overflow, clipped containers, card geometry, broken
images, console errors) and `card-states-{390,1440}.json`.
