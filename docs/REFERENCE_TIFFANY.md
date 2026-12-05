# Reference extraction: tiffany.ae layout and proportion

**Measured:** 2026-12-05, on a production Chrome build, viewport heights 900 (1440/1024),
1024 (768) and 844 (390), device scale 1, `en-US`, no reduced-motion override.
**Method:** Playwright, `getBoundingClientRect()` + `getComputedStyle()` on the live DOM,
plus full-page and per-band screenshots. The probe scripts are committed as
`apps/web/scripts/v24-reference-*.mjs` so every number below can be re-taken.

**Provenance of each source:**

| Surface | URL | Result |
|---|---|---|
| Home | `https://www.tiffany.ae/` | **measured**, HTTP 200, all four widths |
| Collection | `https://www.tiffany.ae/en-ae/jewellery/shop-by-category/necklaces-pendants.html` | **blocked**, Cloudflare "Attention Required" at every attempt (direct navigation, click-through, warm session) |
| Product | `.ae` product detail | **not reached**, because it can only be discovered from the blocked collection page |
| Collection + product (substitute) | `https://www.tiffany.com/jewelry/necklaces-pendants/` and `/jewelry/necklaces-pendants/tiffany-hardwear-necklaces-pendants-1364387664.html` | **measured**, HTTP 200, same platform and design system |

Everything from the collection and product pages is labelled **MEASURED (.com)**.
It is the same design system as `.ae` (identical type families, identical card geometry,
identical 24 px PLP margin) but it is a different regional build, so it is a close substitute,
not the same document. A `.ae` value that could not be read is marked **NOT MEASURED**,
never filled in from a guess.

We copy **proportions and structure only**. No copy, logo, typeface, image or colour is
taken from the reference.

---

## 1. Layout grid

| Width | Content column | Side margin | Listing margin | Columns (listing) | Gutter |
|---|---|---|---|---|---|
| 1440 | **1200 px** (10 elements at exactly 1200; x = 120…1320) | **120 px** each side (auto-centred) | **24 px** (PLP grid 24…1416) | **3** at 448 px | **24 px** |
| 1024 | **992 px** | **16 px** | **16 px** | **2** | **8 px** (MEASURED .com; the .ae home's 3-up band is 439 px at 1440 and stacks to full width) |
| 768 | **728 px** | **20 px** | **20 px** | **2** | **8 px** (MEASURED .com) |
| 390 | **358 px** | **16 px** | **16 px** | **2** at 171 px | **8 px** |

Measured anchors:

- Footer: four link columns at x = **120, 426, 732, 1038**, each **282 px** wide.
  Pitch 306 = 282 + 24 gutter. The whole footer block is 1200 wide inside a full-bleed band.
- Section heading "The Tiffany Experience": x = **142**, width **1156**. That is the
  1200 column with a **22 px inner inset**; the 3-up band below it is **1156 px** wide, so the
  heading and the pictures share one optical edge.
- Wide media band: **1390–1420 px** of a 1440 viewport (**10–25 px** inset), deliberately wider
  than the 1200 text column. The reference uses **two widths**: a text column and a media band.
- The PLP grid is **full-bleed with a 24 px margin** (1392 px of 1440), not the 1200 column.
  Listing pages are wider than editorial pages. This is the single most important proportion.

**Our translation:** `--ed-max: 1200px` for text; `--ed-wide-max: 1390px` for media
and listings; `--ed-margin: clamp(16px, 1.7vw, 25px)`; `--ed-gutter: clamp(8px, 1.7vw, 24px)`.
At 1440 this yields 120 px auto margins on text, 24 px on media, and a listing grid of
**1390 px** whose 3-up cards are **447 px** against the reference's 448 px, on the same
24 px gutter.

---

## 2. Section rhythm (home, 1440)

| # | Band | y | Height | Structure |
|---|---|---|---|---|
| 1 | Hero | 0 | **810** | full-bleed video; 810 = viewport 900 − 90 header, i.e. one screen |
| 2 | Product slider | 900 | **468** | 5 tiles 268 × 268 (1:1), 24 gutters, 268 px text block below; band starts exactly at the hero's edge, no gap |
| 3 | Slider CTA row | 1416 | **62** | 48 px below the tiles; one 360 × 40 outlined button, centred |
| 4 | Category 3-up | 1508 | **497** | 3 images 439 × 439 (1:1), 24 gutters, band 1390 wide; caption row 58 px; **0 px gap** above (it butts the CTA block) |
| 5 | Full-bleed editorial band | 2029 | **675** | 50/50 split: 720 × 675 image + 720 text panel; 24 px below the 3-up; 64 px band margin below |
| 6 | Category 6-up | 2816 | **324** | centred H2 32 px; 6 images 208 × 208 (1:1), 24 gutters; **112 px** gap above |
| 7 | Full-bleed editorial band | 3164 | **675** | mirror of #5, image left / text right; **24 px** gap above |
| 8 | Two-up | 3926 | **643** | centred H3 20 px; 2 images 554 × 396 (**7:5**), 24 gutter, block 1156 wide at x142; **87 px** gap above; **150 px** band margin below |
| 9 | Newsletter | 4792 | ~284 | centred title 20 px, underlined input, 88 px tall beige button |
| 10 | Footer | 5076 | 562 | 4 columns, 11 px uppercase heads, 14 px links, 40 px row pitch |

**The pattern, stated as a rule:** one full-bleed image band, then a text/photo split band,
then a two-up, then another full-bleed. Image bands are separated by **24 px** when they are
part of one editorial run, and by **87–112 px** when a text band interrupts. The page has
**two full-bleed photographic moments** (#5 and #7) and **one two-up** (#8) per screen-length
of editorial. Between the hero and the first full-bleed band there are exactly **three**
image-led sections (slider, 3-up, full-bleed).

**Our translation:** `--ed-band: clamp(56px, 7.8vw, 112px)`, `--ed-block: clamp(40px, 4.6vw, 64px)`,
`--ed-tight: 24px`. Section head → media gap **48 px**; media → next band **64 px**;
text-interrupted bands **88 px**.

---

## 3. Typography (measured computed styles)

| Role | Family | Size | Line height | Weight | Tracking | Case |
|---|---|---|---|---|---|---|
| Display / hero | Sterling SSM | **52 px** (1440), 40 px (768, 390) | **57.2 px** (1.10), 44 px | **325** | **−2.08 px** = −0.04em (−1.6 px at 40) | sentence |
| Section H2 | Sterling SSM | **32 px** | 24 px line box | 400 | normal | sentence |
| Card / band H3 | Sterling SSM | **20 px** | 24 px | 325 | +0.5 px | sentence |
| PLP H1 (.com) | Santral Book | **40 px** (1440), 24 px (1024↓) | **48 px** (1.20), 32 px | 500 / 325 | **−0.32 px** (−0.48 px at 24) | sentence |
| Body | Santral W01 | **14 px** | **24 px** (1.71) | 200 | normal | sentence |
| Nav | Santral W01 | **14 px** | 20 px | 200 | normal | sentence |
| Label (footer, captions) | Santral W01 | **11 px** | 16 px | **600** | **+0.88 px** = +0.08em | UPPERCASE |
| Button | Santral W01 | **14 px** | 14 px | 400 | normal | UPPERCASE |
| Card brand (.com PLP) | Sterling SSM | **16 px** | 24 px | 325 | −0.32 px | sentence |
| Card name (.com PLP) | Santral Book | **13 px** | 20 px | 400 | −0.26 px | sentence |
| Card price (.com PLP) | Santral Book | **16 px** | 24 px | 400 | −0.32 px | sentence |
| PDP CTA (.com) | Santral Semibold | **11 px** | 16 px | 400 | **+0.88 px** | UPPERCASE |

Two families, one job each: a high-contrast serif for display and card names, a geometric
sans for body, labels and buttons. **No display weight above 500.** The display's tracking is
negative at every size and the labels' is positive; nothing else is tracked.

Our families stay **Montserrat** (display) and **Manrope** (body) — ADR-030. The
display scale is set to the reference's own 52 px at 1440 and its tracking to
`-0.04em`, so the heading occupies the same optical width as the reference's
serif; the leading is 1.08 instead of the reference's 1.10 because Montserrat's
larger x-height already fills the line. Labels keep our existing `0.14em`
tracking (wider than the reference's 0.08em) because Manrope's 11 px caps read
tighter than the reference's sans.

---

## 4. Image ratios

| Placement | Rendered size | Ratio |
|---|---|---|
| Home hero | 1440 × 810 | **16:9** (fills one screen under the header) |
| Home product slider tile | 268 × 268 | **1:1** |
| Home category 3-up | 439 × 439 | **1:1** |
| Home category 6-up | 208 × 208 | **1:1** |
| Home full-bleed band image | 720 × 675 (half of 1440 × 675) | **1.067:1**, whole band **2.13:1** |
| Home two-up | 554 × 396 | **7:5** (1.4:1) |
| PLP card (.com) | 448 × 448 (1440), 171 × 171 (390) | **1:1** |
| PDP hero (.com, 390) | 358 × 256 | **7:5** |

Images per screen (1440 × 900): the home's first screen is **one** image (the hero). The
second screen holds **five** product tiles. The 3-up band holds **three**. The 6-up holds
**six**. The editorial two-up holds **two**. A listing page at 1440 shows **three** cards per
row, and at 390 **two**.

**Our translation:** hero untouched; listing and strip media **1:1**; editorial band media
**16:15** on desktop (720 × 675, the reference's exact half) and **1:1** stacked; two-up
media **7:5** (588 × 420 at 1440).

---

## 5. Card composition

**Home product tile (measured):** 268 px square image; **269 px** card height in the row;
text block starts immediately under the image with **0 padding** on the sides (the text is
centred); brand line 14 px / 20 px, product name 13 px / 20 px, **no price on the home slider**.
No border, no radius, no shadow, no background. Hover: the tile runs a 0.2–0.3 s `all`
transition; on `.com` the tile swaps to a second image and shows a small bag control.

**PLP card (MEASURED .com):** 448 px image (1:1), then a **160 px** text block:
brand **16/24**, name **13/20**, price **16/24**, all left-aligned; badge "Early Access" at
**14 px** on **#F4F0EA**, 7 px 10 px padding, square. No border, no radius, no shadow.
Card total **608 px**. Hover: second image + a bag button (no lift, no shadow).

**PDP (MEASURED .com, 1440):** 3-column page; media column **448 px**; title 40/48 at
y624; price 16/24 at y700; CTA **448 × 60** at y748, black, uppercase 11 px. The right column
holds the buy panel. On 390 the order is gallery → "1 / 6" counter → title → subtitle →
price → 60 px CTA → express-checkout panel.

**Our translation:** card = 1:1 image + 0 horizontal padding + **kind label 11 px** +
**name 15.5 px** + **one fact line 13.5 px** + **price 14.5 px**. No border, no radius, no
shadow; hover is a 2 px underline on the name plus a 0.94 image opacity, 220 ms. We cannot
swap a second image: we do not hold one per record, and borrowing one would be dishonest.

---

## 6. Navigation

| Property | Measured |
|---|---|
| Position | `fixed`, transparent over the hero, white chrome |
| Announcement bar | **42 px** teal, 14 px centred, dismissible arrows |
| Header height | **90 px** at 1440 (207 px with the mega menu open), **141 px** at 768/390 |
| Structure | utility row (store locator, search, account, bag) above a centred wordmark, primary nav row under the wordmark |
| Mega menu | **1176 px** wide at x120, **4 columns**, **24 px** column gap, 18 links in the first column alone |
| Mobile | hamburger + search + centred wordmark + two icons; menu is a full-height drawer |
| Current page | underlined nav item, `aria-current` semantics not verified |

**Our translation:** the header is out of scope and stays exactly as it is. The editorial
pages therefore reserve the header's own height with the existing `mp-page--overlay` shelf,
unchanged, and add no second navigation.

---

## 7. Motion (measured)

| Element | Property | Duration | Easing |
|---|---|---|---|
| Nav link (level 0) | `color` | **0.3 s** | `ease-in-out` |
| Nav / text link | `background-size` (underline wipe) | **0.3 s** | `ease` |
| Buttons | `background-color`, `border-color`, `all` | **0.2–0.3 s** | `ease` |
| Mobile drawer item | `transform, opacity` | **0.2 s** | `ease` |
| Modal close | `opacity` | **0.3 s** | `ease` |
| Product tile | `all` | 0.2–0.3 s | `ease` |

**No scroll-driven animation was observed** on the home: no parallax, no pinned section, no
entrance-on-scroll library. Motion is state feedback only, under 300 ms. Reduced-motion
behaviour was not measured (the reference does not expose a visible alternative), so we
**infer** the safe behaviour and implement our own: every editorial transition is removed
under `prefers-reduced-motion`, with no loss of state.

**Our translation:** one duration pair, `220 ms` state and `420 ms` band reveals; one easing
family; hover and focus are the only mandatory motion. No scroll-jacking, no pinned bands.

---

## 8. What the reference does that we deliberately do not

| Reference | Ours |
|---|---|
| Video hero, auto-playing | Our hero is unchanged: one photograph, no autoplay |
| Second hover image per card | One image per record, because one is what the record holds |
| "Early Access", "Must-Have" badges | No urgency badge; the only badge is the evidence or demo label |
| Promotional announcement bar with a gift claim | No shipping, gifting or promotion claim |
| Newsletter signup with a promise | No subscription promise where the backend does not exist |
| Prices on every PLP tile | A price only where the record carries one; otherwise the fact line says so |
| Brand line + name + price on every card | Kind + name + one fact + price, so the card states what the record is |
| 559-product count | Real counts only, from the catalogue |

## 9. Values we could not measure

| Value | Status |
|---|---|
| `.ae` collection page: H1, toolbar, grid, card | **NOT MEASURED** — Cloudflare 403 on every attempt. `.com` equivalents above are used and labelled. |
| `.ae` product page composition | **NOT MEASURED** — unreachable from the blocked collection page |
| Focus-visible styling on the reference | **NOT MEASURED** — not captured by the probe |
| Exact breakpoint declarations | **NOT MEASURED** — only the rendered states at 1440/1024/768/390 are known, so breakpoints are placed where our own content breaks |
| Reference font licences / files | **NOT MEASURED / not usable** — we keep Montserrat + Manrope |
| Dark theme | **NOT MEASURED** — the reference serves one light theme |
