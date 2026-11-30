# v15 homepage evidence: cut and polished

The rebuilt homepage, measured on the production build (`next start`,
`DATABASE_URL` empty) at 320, 390, 430, 768 and 1440. The hero composition and
the navbar are unchanged; every section below the hero is new material.

## Shots

| File | What it shows |
|---|---|
| `home-320.png`, `home-390.png`, `home-430.png`, `home-768.png`, `home-1440.png` | Full-page captures at each width |
| `home-320-reduced.png`, `home-390-reduced.png`, `home-768-reduced.png`, `home-1440-reduced.png` | The same page with `prefers-reduced-motion: reduce` |
| `hero-search-states.png` | The state sheet: idle, focus, loading, results, empty, error at 390 |
| `search-idle-390.png` … `search-error-390.png` | The six states as individual frames |
| `audit.json` | Per-width axe, overflow, section grounds, radii, heights, hero metrics |
| `contrast.json` | 189 measured text/ground pairs, worst case per target |
| `search-states.json` | The state sheet's captions and sources |

Two capture notes, so the numbers are readable as evidence rather than as
claims:

- The variety band is the page's only translated element. A full-page capture
  resizes the viewport, and a composited marquee layer is not reliably repainted
  into the taller frame (the first pass showed empty trays the live page never
  shows). The audit parks the band at its start position for the shot; the live
  page loops.
- Below-the-fold plates are forced eager for the capture only, so a full-page
  screenshot is not caught mid-load. The shipped page keeps `loading="lazy"`.

## Section table

Ground, radius and height, read from the DOM (`audit.json`). Every section below
the hero is a 28 px plate inside the page gutter; the hero is full bleed and
square by design.

| # | Section | Ground | Plate radius | 390 | 1440 | Action |
|---|---|---|---|---|---|---|
| 1 | Hero | photograph | none (full bleed) | 844 (100vh) | 900 (100vh) | The ask field (plus one quiet link: Ask a gemologist) |
| 2 | Varieties | `obsidian-top` (gold light entering from above) | 28 | 581 | 764 | See all varieties → `/varieties` |
| 3 | Collection | `gold-leaf` (light gold gradient) | 28 | 582 | 838 | Enter the collection → `/gemstones` |
| 4 | Jewellery | `obsidian` | 28 | 557 | 692 | Enter the jewellery rooms → `/jewellery` |
| 5 | About | `paper` | 28 | 403 | 701 | Read about the house → `/about` |
| 6 | Design your own | `obsidian` (flat) | 28 | 580 | 393 | Open the configurator → `/design-your-own` |
| 7 | AI gemologist | `paper` | 28 | 293 | 313 | Ask the AI gemologist → `/concierge` |
| 8 | Try-on | `obsidian` | 28 | 559 | 667 | Open the try-on studio → `/ar/webar-tz-0131` |
| 9 | Certificate | `paper` | 28 | 547 | 589 | Open the record → `/products/...` |
| 10 | Closing | `obsidian-rising` (gold molten from below) | 28 | 224 | 206 | Request a private viewing → `/contact` |
| 11 | Footer | `paper` | 28 | 574 | 563 | Navigation surface (disclosures on a phone, columns from 1024) |

The rhythm is the brief's: gradient → warm paper → obsidian → gradient. Three
sections carry a gradient ground (2, 3 and 10: the two lit obsidian bands and
the gold field). The other three dark bands (4, 6, 8) are flat obsidian, so the
light stays a signal instead of becoming wallpaper.

### Radius inventory

| Element | Radius | Token |
|---|---|---|
| Section plate | 28 px | `--mh15-r-section` (local step above the system scale) |
| Card (variety, collection stone, dossier, ledger row, step panel) | 20 px | `--mi-r-dialog` |
| Image inside a card (4 px mount keeps the curves concentric) | 16 px | `--mi-r-card` |
| Try-on device frame / screen | 26 / 20 px | `--mi-r-dock` / 20 |
| Buttons, action pills, chips, search field | full | `--mi-r-pill` |
| Search suggestion rows, footer disclosure rows | 12 px | `--mi-r-input` |

### Gold as material

| Where | Treatment |
|---|---|
| Section grounds | three: `obsidian-top` (lit from above), `gold-leaf` (a full gold field), `obsidian-rising` (molten from below) |
| Every card and mount | 1 px masked gradient hairline (`#E8C96A → #C9A84C → #8B6914` at low alpha) |
| The one gradient word | "stone" in the Design your own heading (`background-clip: text`, solid gold fallback) |
| The closing line | full-line gold gradient text at 8.2:1 or better against the band |
| The one filled CTA | `--mi-gold-cta` pill, 54 px, white 11/800 |
| The hero submit | the same `--mi-gold-cta`, 44 px circle on a phone, 48 px named pill from 560 |

## The hero, unchanged

Everything the brief locked is byte-identical in behaviour and measurements:
full bleed, 100svh, one photograph at `brightness(.5) saturate(1.06)`, the
slogan's own centre line on the viewport's centre line (measured offset **0 px**
at all five widths), one line from 768 (96 px at 1440), two lines below it, and
one quiet link under the field.

The one number that moved is the field's height, from 58 to 60 px on a phone and
64 px from 768. The hero's padding is now *derived* (`padTop = trailing block +
padBottom`) instead of hard-coded at 230 px, so the slogan cannot drift when the
field changes. Worst-case contrast behind the type: title 13.56:1 at 390 and
12.7:1 at 1440, quiet link 9.53:1 / 9.62:1.

## The hero search: before / after

| | v14 | v15 |
|---|---|---|
| Field height | 58 px | 60 px (phone) / 64 px (≥768) |
| Radius | 12 px | full pill |
| Border | 1 px flat gold at 45% | 1 px masked gold gradient, bright at the top-left edge |
| Surface | `rgba(8,18,30,.62)` | glass: navy 56% + a white 16→4% sheen + `blur(18px) saturate(1.3)` (the page's only glass, because it floats on a photograph) |
| Leading glyph | 17 px magnifier, 66% white | 18 px magnifier, gold-bright 86% |
| Shortcut hint | none | `/` key cap, 26 px, shown while the field is empty and from 360 px up (the shortcut it advertises already existed) |
| Submit | 46 px white rounded-8 button, "SEARCH" 11/700 | 44 px gold-gradient circle with an arrow on a phone; 48 px gold-gradient pill with "Search" from 560 px |
| Clear | 44 px plain | 44 px ghost circle, 12 px radius hover fill |
| Focus | 2 px ring at 55% gold on the form | 2 px pale-gold ring (`#F1DC9B`) on the form, offset 3 px; the input itself never rings |
| Panel | 12 px radius, 32vh cap, solid deep | 20 px radius, gold gradient hairline, blurred deep 94%, rows 52 px on a 12 px radius, 176 px cap on a phone (so the fixed demo notice is never covered) and `min(34vh, 340px)` from 768 |
| Contrast, typed text | 13.5:1 (v14 measurement) | 11.75:1 at 320–1440 (measured over the glass) |

Behaviour, ARIA and the keyboard contract are untouched: `role="search"` form,
`role="combobox"` input with `aria-expanded`, `aria-controls`,
`aria-autocomplete="list"`, `aria-activedescendant`, the polite live region, and
`/` focus, Escape clear then blur, ArrowUp/Down, Enter. Verified in
`v15-link-focus.mjs`: 39 links resolve, 26 tab stops all paint an indicator, `/`
focuses, Escape clears, a second Escape blurs, ArrowDown sets
`aria-activedescendant` and `aria-expanded=true`, Enter opens the suggestion.

## Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | 0 errors |
| Build, `DATABASE_URL` empty | exit 0 |
| Tests | **618 passed / 21 skipped** (`apps/web`, unchanged) |
| `node scripts/check-slop.mjs` | clean |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** at 320, 390, 430, 768, 1440; 0 again at 320, 390, 768, 1440 with reduced motion |
| Horizontal overflow | **0 px** at 320, 390, 430 (and at 768/1440) |
| Section heights at 390 | none over 70vh (max 69.0vh, the collection) |
| Section heights at 430 | none over 70vh (max 69.0vh) |
| Home initial JS | **210.8 KB gzip, identical to the v14 baseline** |
| Contrast | 189 measured pairs, **0 fail, worst 4.64:1** (the gold CTA's white label on its lightest stop) |
| Links on `/` | 39 unique internal hrefs, all resolve (GET, redirects followed) |
| Keyboard | 26 tab stops, every one paints a focus indicator |
| Hero centre offset | 0 px at 320, 390, 430, 768, 1440 |

Known conditions, stated rather than hidden:

- At 320 the Design your own (79.7vh), certificate (72.6vh) and footer (70.4vh)
  bands run past 70vh. The 70vh rule is a 390 rule (it was introduced that way
  in v14, which also exceeded it at 320); at 320 the copy simply wraps further.
- At 768 and 1440 five sections run past 70vh by design: the variety band, the
  photographic tray, the bench split, the house page and the device stage. The
  cap is a phone rule, not a desktop one.
- `.mh15-plate { overflow: clip }` is deliberate: it rounds the plate's contents
  without creating a scroll container, so a rail's snap and a section's own
  geometry are unaffected. The Design your own head is not sticky: the
  storefront wrapper sets `overflow-x: clip`, which makes it the sticky
  container, so a pin there could never move (v14 declared one; v15 removed it
  rather than shipping dead CSS).
- axe reports 460 "incomplete" nodes, all `color-contrast` over a gradient
  ground: axe cannot resolve a gradient, so those pairs are measured instead by
  `v15-contrast.mjs` (189 pairs, 0 fail). Incomplete is not a violation.

## What was deliberately left untouched

- The navbar, in every respect: markup, classes, styles, order, behaviour.
- The hero's composition: photograph, veil, slogan size/weight/tracking, the
  single column, the quiet link, the demo badge.
- Every sentence of copy below the hero, the "Illustrative photographs" lines,
  the collection's "carat and price are the record's" note, the certificate's
  "Not recorded" fallback, the demo badge.
- The page's order and its one-action-per-section rule.
- No dependency was added. No client component was added: the only client code
  on the page is still `HomeSearch`, so the initial JS is unchanged at 210.8 KB.
- No fabricated product, price, certificate, testimonial or shipping promise.
  The only new copy is a `/` key cap that advertises an existing shortcut.
- The footer's markup: the shared component was restyled (`mh14-` →
  `mh15-`) so the whole storefront closes with the same plate. Other routes were
  re-audited: `/varieties`, `/jewellery`, `/search`, `/varieties/tanzanite`,
  `/contact` report 0 axe nodes. `/about` has 3 pre-existing contrast nodes in
  its own `portal-badge` / `client-list` markup, untouched by this work.

## Reproduce

```bash
pnpm --filter @maihan/web run build
pnpm exec next start -p 3115            # DATABASE_URL unset
BASE_URL=http://localhost:3115 node apps/web/scripts/v15-home-audit.mjs
BASE_URL=http://localhost:3115 node apps/web/scripts/v15-contrast.mjs
BASE_URL=http://localhost:3115 node apps/web/scripts/v15-search-states.mjs
BASE_URL=http://localhost:3115 node apps/web/scripts/v15-link-focus.mjs
```
