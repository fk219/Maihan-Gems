# v17 page theme: one card everywhere, five more routes on the shells

Phase 2 of the card consolidation. Every storefront surface that still rendered
the develop-era card now renders `RecordCard`; `/settings`, `/pairs`, `/shop`,
`/browse` and `/design-your-own` sit on the shared page shells. Measured on the
production build (`next start`, `DATABASE_URL` empty) at 320, 390, 768 and 1440.

---

## 1. The five routes, and the shells they use

| Route | `PageShell` | `PageMasthead` | `SectionHeader` | `RecordCard` | Shared states |
|---|---|---|---|---|---|
| `/settings` | ✓ `overlayHeader` | ✓ | ✓ ×2 | ✓ 6 settings | `EmptyState`; `PageSkeleton`; shared error + not-found |
| `/pairs` | ✓ | ✓ | ✓ ×2 | ✓ 4 pairs | `EmptyState` ×2; `PageSkeleton` |
| `/shop` | ✓ | ✓ | ✓ | ✓ pairs 4, settings 6; stones via explorer | `EmptyState` ×2; `PageSkeleton` |
| `/browse` | ✓ | ✓ | ✓ | ✓ 9 via `CollectionExplorer` | `EmptyState` (explorer); `PageSkeleton` |
| `/design-your-own` | ✓ `overlayHeader` | ✓ | ✓ ×3 | — (the entry carries no record) | studio's own empty state (client, unchanged) |

`/shop` is the one route with a control between the masthead and the records:
a three-segment tab bar (`role=tablist`, native buttons, only the active panel
mounted). Each panel was measured as its own document state.

### What each page is now

- **`/settings`** — masthead with the real category counts; four setting-type
  tiles with counts derived from the catalogue (`#ring-settings`,
  `#necklace-settings`, `#earring-settings`, `#three-stone-settings`, the four
  anchors the header dropdown links to); the full ledger as cards.
- **`/pairs`** — masthead with the pair and earring-mount counts; the earring
  mounts a pair may attach to (INV-02); every pair as a card, linking to the
  pair's own record. The old card sent every pair to one hard-coded setting.
- **`/shop`** — masthead with the three counts; stones, pairs and settings as
  three panels of the same card.
- **`/browse`** — masthead and one section around the existing explorer.
- **`/design-your-own`** — masthead with the studio-pool counts (omitted when
  the pool is empty); the four steps; the three families the studio builds,
  each with no price; then `#dyoj-studio`, where the configurator mounts
  unchanged.

---

## 2. The legacy card, retired

| Evidence | Result |
|---|---|
| `apps/web/src/components/mgh/ProductCard.tsx` | deleted |
| `apps/web/src/components/mgh/catalog/ProductCard.tsx` (re-export shim) | deleted |
| `apps/web/src/components/mgh/catalog/MatchedPairsClient.tsx` (its only remaining reason to be a client boundary) | deleted |
| `apps/web/src/components/mgh/catalog/HeroBackgroundVideo.tsx` (mounted only by the two replaced page bands) | deleted |
| `grep -r "mgh/ProductCard" apps/web/src` | **0 matches** |
| `grep -r "mgh/catalog/ProductCard" apps/web/src` | **0 matches** |
| `.mh-card` nodes rendered on the five routes + `/card-preview` | **0** (audit, 32 states) |
| `'use client'` added | **0** |

`apps/web/src/components/catalog/ProductCard.tsx` is **not** the legacy card. It
is the doc 08 catalogue primitive over `ProductSummary`, it is imported only by
`components/design-system/design-system.spec.tsx`, and no route renders it. It
stays because its unit spec is part of the 618.

### Honest content replaced, not restyled

| Was | Now |
|---|---|
| `/settings`: four category cards priced $1,650 / $2,280 / $1,380 / $2,890 | four type rooms with counts derived from the catalogue; the price lives on the record |
| `/design-your-own`: three creation cards priced $5,850 / $4,900 / $4,200 | three families with no price; the only link is the studio |
| `/pairs` and `/shop`: every pair linked to `/settings/SET-EAR-DROP-04` | each pair links to its own `/products/{slug}` record |
| `/settings` and `/design-your-own`: page-local dark hero with a stock video | `PageMasthead` on the paper stage; the homepage hero and `RecordHero` are untouched |

Every "Illustrative" label on the homepage and the fixed demo badge are
unchanged. No count, price, origin or certificate on the five routes is
invented: a value the record does not carry is omitted.

---

## 3. Shared states

| Surface | Before | Now |
|---|---|---|
| `settings/`, `pairs/`, `shop/`, `browse/`, `jewellery/` `loading.tsx` | `ListSkeleton` (develop-era 24 px plate, 10:14 card, facet bar) | `PageSkeleton` (the shell + masthead box + 4:5 card grid) |
| `ListSkeleton` itself | the old frame | delegates to `PageSkeleton`, so it cannot drift again |
| `CollectionExplorer` busy state | the old card frame | the canonical 20 px tray and 4:5 media, built inline on the shared Skullet bones (a client component; importing the shared skeleton added 2.4 KB gzip to every explorer route) |
| `CatalogErrorView` | legacy `.error-state` + `.button` | `PageShell` + the page theme's `ErrorState`, with `mp-action` recovery |
| Empty states on the five routes | — (none existed) | `EmptyState` with a real next action on `/settings`, `/pairs` and both `/shop` panels; the explorer keeps its filter-aware `EmptyState` |

`data-states.spec.tsx` now asserts `settings/loading.tsx` renders `PageSkeleton`;
the suite stays at 618 passed / 21 skipped.

---

## 4. Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | **0 errors** |
| Build, `DATABASE_URL` empty | **exit 0** |
| Tests (`vitest run`) | **618 passed / 21 skipped** |
| `node scripts/check-slop.mjs` | **clean** |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** — 5 routes + `/card-preview`, 32 measured states (24 page loads; `/shop` ×3 panels), 4 widths |
| Horizontal overflow | **0 px** at 320/390/768/1440 |
| Clipped layout containers | **0** |
| Missing in-page anchors | **0** (`/settings` ×5, `/design-your-own` ×1) |
| Broken images | **0** |
| Card media ratio | **0 off-ratio**; every visible card image is 4:5 |
| Console errors | **0** |
| Internal links resolved | **54 destinations, 0 failing** (redirects disabled; hash targets present) |
| `<h1>` per route | **1** on all five (the 2 on `/card-preview` are pre-existing) |
| `.mh-card` (legacy) rendered | **0** |
| Headers invented | **0** |
| No new client JS | see below |

### Initial JS, before and after

Same method as `check-bundle-budgets.mjs`: `rootMainFiles` + the route's
client-reference chunks, gzip of the exact bytes. "Before" is the v16 build at
`HEAD` measured with the same script; the source of the category route was not
changed in this diff.

| Route | Before | After | Delta |
|---|---:|---:|---:|
| `/settings` | 185.7 KB | 177.5 KB | **−8.2** |
| `/pairs` | 185.8 KB | 177.5 KB | **−8.3** |
| `/shop` | 192.1 KB | 186.0 KB | **−6.1** |
| `/browse` | 182.9 KB | 185.3 KB | **+2.4** |
| `/design-your-own` | 185.3 KB | 178.2 KB | **−7.1** |
| **Five-route total** | **931.8 KB** | **904.5 KB** | **−27.3** |

No `'use client'` module was added; two were removed. Four routes fell 6–8 KB.
The `+2.4` on `/browse` is a chunk regroup: removing the legacy card as a client
consumer caused webpack to split the card (`764`, 2.8 KB) and the explorer
(`8000`, 5.0 KB) out of a larger shared chunk. The untouched category route,
which also renders the explorer, moved by the same +2.4 (182.9 → 185.3), which
is why this is read as repartition rather than new route code.

### Pre-existing conditions, stated rather than hidden

- **The category-page budget still fails.** `/[varietySlug]` is 185.3 KB against
  the SoT's 170 KB (it was 182.9 before this phase). The fix is the explorer
  split/deferred, not a presentation change.
- **`/card-preview` has two `<h1>`s.** `PageMasthead` plus the `RecordHero`
  demo. The route is noindex and unlinked, and it is not one of the five.
- **axe reports "incomplete", not violations, over gradients.** The plate, card
  and hero hairlines are gradients; the tokens in use were checked with the
  contrast formula (ink 17.11:1, muted 6.32:1, gold ink 7.07:1 on `#FFFDF8`).
- **The demo badge is fixed** at the bottom of the viewport and covers the
  lowest ~120 px of a phone screen. It is a required notice; the full-page
  captures pin it to the first screen's bottom, and it is hidden only for the
  card element shots.

---

## 5. Deliberate deviations

1. **"Hero untouched" means the homepage hero and `RecordHero`.** The page-local
   dark bands on `/settings` and `/design-your-own` were the thing v16 §7 named
   as needing `PageMasthead`; they are gone. The homepage composition and the
   record hero are not changed.
2. **The DYO studio body is still the legacy configurator.** The brief defers
   it: the entry page is converted, the interactive studio is mounted unchanged
   inside `#dyoj-studio`. It is the one dark, non-theme surface on the page.
3. **`CollectionExplorer`'s filter chrome is still its own dense surface.**
   It is a shared client component already shipped on `/varieties` and
   `/colour`; this phase aligned the card it renders and the skeleton it shows,
   not its toolbar. It is the one legacy component inside an otherwise themed
   page.
4. **`/settings` type tiles carry no price and no destination.** The four header
   anchors are preserved; a type is a summary, not a record, so it neither
   prints a price nor pretends to be a control.
5. **`/design-your-own` has no `loading.tsx`.** One did not exist before, and a
   card-grid skeleton on a page with no cards would reserve the wrong box. The
   route's async work resolves before the studio's own empty state renders.

---

## 6. Screenshots

`settings-{390,1440}.png`, `pairs-{390,1440}.png`, `shop-{390,1440}.png`,
`browse-{390,1440}.png`, `design-your-own-{390,1440}.png`, plus the card state
sheet (`card-default`, `card-badge`, `card-no-image` at 390/1440). The card
itself did not change; the sheet is a regression capture.

`audit.json` holds every per-route × width measurement, every `/shop` panel
state, and the console log.

---

## 7. Reproduce

```bash
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build            # DATABASE_URL unset
pnpm exec next start -p 3217                   # DATABASE_URL unset

BASE_URL=http://localhost:3217 node apps/web/scripts/v17-page-audit.mjs
BASE_URL=http://localhost:3217 node apps/web/scripts/v17-link-check.mjs
node apps/web/scripts/v17-initial-js.mjs
node scripts/check-slop.mjs
pnpm --filter @maihan/web run test
pnpm --filter @maihan/web run check:budgets
```

`BROWSER_CHANNEL=chrome` (or `msedge`) runs the audit on an installed channel
when Playwright's bundled Chromium is not present. The numbers above were
measured on the installed Chrome 158 channel.
