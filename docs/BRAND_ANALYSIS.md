# BRAND ANALYSIS — Four luxury storefronts at 1440 px, and a design spec for Maihan Gems

**Status:** analysis and proposal. Nothing here is implemented.
**Date:** 2026-11-28
**Viewport:** 1440 × 900 desktop for all four sites. "First two viewports" therefore means
0–1,800 px down the page.
**Method:** live browsing in the user's Chrome via the browser extension; DOM, computed
styles, CSS transition/keyframe data and section geometry were read directly. Screenshots
were taken at each scroll position named in Appendix B.

Everything marked `OBSERVED` was read from the live page. Everything marked `INFERRED` is a
design proposal. No observation is inferred from memory or from the brand's reputation.

### Caveats (what was not clean)

| Site | Condition | Handling |
|---|---|---|
| Apple | Geo-redirect shows a 70 px "Choose another country or region" banner above the nav. It is not part of the US design. | Measurements of the page begin below it; noted where it affects a number. |
| Cartier | The `cartier.com` tab carries a 110 % Chrome page zoom (devicePixelRatio 1.1), so a 1440 emulated viewport laid out at 1309 CSS px. | Emulated at 1584 × 990 so the **layout** viewport measured exactly 1440 × 900; all px values below are CSS px at that width. |
| Bulgari | An Akamai non-interactive challenge cleared in ~1.1 s before content rendered. | Waited for the challenge to clear; no data taken from the challenge frame. |
| Pandora | A "Sign in for the best experience" modal covers the page on first load. | Recorded as an observation; dismissed/reloaded before measurement. Its backdrop also dims the page, so an early screenshot was discarded. |

No site blocked analysis. No value below is invented; where a site does not expose a value
(e.g. hover imagery), that is stated.

---

## 0. The finding, in one paragraph

All four sites are **editorial surfaces with a commerce layer underneath**, not catalogues
with decoration on top. On every one of them the first two viewports contain **zero prices**
— even Bulgari, the only one that puts prices on its homepage, does not show one until
2.8 viewports down. The commerce arrives as *named objects* (Apple, Bulgari, Pandora) or
*collections* (Cartier) after the world has been established. Their authority comes from a
small type ladder, edge-to-edge photography at 77–100 vh, 32–64 px margins, borderless
cards, and motion that is almost entirely 150–320 ms hover state plus one slow media
entrance. Maihan's homepage currently has the opposite balance: it is a strong editorial
statement with almost no photography, a 115 px headline, a 90-second marquee, scroll-driven
blur on every section, and no product, price or service layer at all.

---

## 1. Apple — apple.com (`OBSERVED`, 2026-11-28)

### A. Structure

| Order | Block | Height (px) | Surface |
|---|---|---|---|
| 0 | Country banner | 70 | dark |
| 1 | Global nav (sticky) | 44 | `rgb(22,22,23)` |
| 2 | Hero tile 1 — Apple Store Black Friday Event | 692 | `#000f3e` |
| 3 | Hero tile 2 — iPhone | 692 | `#f5f5f7` |
| 4 | Hero tile 3 — MacBook Neo | 692 | `#f5f5f7` |
| 5 | Promo grid — 6 tiles (Gifts, Watch S12, iPad, AirPods Pro 3, Apple Upgrade, Apple Card) | 6 × 580 in 2 columns | 2 dark, 4 light |
| 6 | "Endless entertainment" gallery | 957 | `#f5f5f7` |
| 7 | Footer | 1,069 | `#f5f5f7` |

Document height 6,028 px. Hero band = 2,100 px; promo band = 1,764 px.
**Products in the first two viewports (0–1,800 px):** 0 with a price; 3 marketing tiles
(1 full in V1, iPhone and MacBook Neo in V2). **Verdict:** manifesto/product-marketing.
The Store is a separate destination; the homepage sells the object, never the transaction.

### B. Card anatomy (promo tile)

- Image occupies the upper ~60–65 % of the tile, full-bleed to the tile edge.
- Then, centred: product logotype or headline (40 px), one subhead (21–28 px), one or two
  pill buttons.
- Text sits at the **top** on light tiles and at the **bottom** on dark tiles.
- No border, no radius on the tile, no shadow. The tile itself is the card.
- Buttons: primary `#0071e3`, 44 px tall, 17 px label, `border-radius: 980px`,
  padding `11px 21px`; secondary is a transparent pill with a 1 px blue border.
- Badge ("Offer ends 11.30"): 17 px/600, `rgba(245,245,247,0.14)` fill, `#d2d2d7` text,
  padding `6px 9px`, radius 6 px.
- Hover: colour transition only, 0.32 s `cubic-bezier(0.4,0,0.6,1)`; no lift, no zoom,
  no shadow.

### C. Type system

- Display: **SF Pro Display**; text: **SF Pro Text**. Two families.
- Eight sizes on the homepage: 56, 40, 28, 24, 21, 17, 14, 12 px.
- Hero 56/60 (0.93 ratio, `-0.28px`), tile headline 40/44 (1.10), subhead 28/32 (1.14),
  card headline 24/28 (1.17), body 17/25 (1.47), caption 12/16 (1.33).
- Weights: 600 display, 400 body; 700 appears only at 21 px.
- Labels are 12 px, **not** uppercase, `-0.12px` — Apple is the one site that does not use
  tracked caps for labels.

### D. Colour and surface

Sampled down the page: **68 % `#f5f5f7`**, **23 % `#000000`**, **6 % `#000f3e`**,
**2 % `#0071e3`**, **2 % `#ffffff`**. Gold: none. The accent is a single blue, used only
on actions.

### E. Grid and spacing

- Fluid, no max width. Outer margin 12 px, gutter 12 px.
- Promo tiles 695 px wide at x = 12 and 719 → 12 px gutters.
- Section rhythm: 692–810 px for editorial tiles (0.77–0.90 vh), 580 px for promos
  (0.64 vh), 957 px gallery.

### F. Motion

- Hover colour: 0.32 s `cubic-bezier(0.4,0,0.6,1)` on 237 elements.
- Opacity/transform: 0.24 s ease (114), 0.32 s (32), 0.18 s (25).
- Nav search: `globalnav-search-fade-and-slide` 0.32 s `cubic-bezier(0.4,0,0.6,1)`.
- **Zero** `animation-timeline` / scroll-driven rules. No parallax, no reveal-on-scroll.

### G. Navigation

44 px bar, 11 text items (Store, Mac, iPad, iPhone, Watch, Vision, AirPods, Home, Entertainment,
Accessories, Support) + logo + search + bag. Hover opens a full-width
dark mega panel (~520 px), 3 columns: "Explore Mac" (24 px display links), "Shop Mac"
(12 px), "More from Mac" (12 px). The page behind is blurred/dimmed. Search is an icon in
the bar; bag is an icon at the far right.

### H. Trust and service

Footer 1,069 px: a 980 px legal/offer block, then five 196 px link columns (Shop and Learn,
Account, Apple Store, For Business, Apple Values), then country selector, copyright. Service
proof appears as links (Order Status, Apple Trade In, Financing, Personal Setup, Certified
Refurbished) rather than promises. The Black Friday terms are stated in full in the footer.

---

## 2. Cartier — cartier.com/en-ae (`OBSERVED`)

### A. Structure

| Order | Block | Height (px) | Surface |
|---|---|---|---|
| 1 | Promo bar — "SAME DAY DELIVERY IN DUBAI ON ORDERS PLACED BY 4PM." | 40 | `#E7E7E7` |
| 2 | Main bar — country, language, services, search; centred wordmark; account | 98 | white |
| 3 | Nav row (sticky with header, total 212) | 74 | white |
| 4 | Hero carousel slide 1 — Marvellous Dreams | 810 | 1920×1080 image |
| 5 | Slide 2 — image only + DISCOVER | 810 | 1920×1080 |
| 6 | Slide 3 — Merry and Bright | 810 | 1920×1080 |
| 7 | Slide 4 — On Festive Time | 810 | 1920×1080 |
| 8 | A Final Flourish | 607 | 2048×864 |
| 9 | Our Services strip | 164 | white |
| 10 | Book an Appointment / Contact an Ambassador (2-up) | 846 | 2 × 672 px images |
| 11 | Footer | 447 | white |

Document ~5,857 px. Hero copy is anchored to the **bottom centre** of each slide: title at
y = 628 inside an 810 slide, body at 684, CTA at 744 → 32 px bottom padding.
**Products in the first two viewports:** 0. **Prices:** 0 anywhere on the homepage.
**Verdict:** manifesto. Cartier's homepage is a magazine, and the shop is one click away.

### B. Card anatomy

The homepage has no product cards. The nearest unit is the mega-menu collection tile:
157 × 140 px image (≈1.12:1), name below in 12 px uppercase / 0.8 px tracking, **radius 0**,
no border, no shadow, no price.
Hero CTA: 34 px tall, 12/18 uppercase, `0.909px` white border, `0 12px` padding, radius 0.
Filter chips: 38 px tall, 11 px, 1 px `#dedede` border, radius 0.

### C. Type system

- **Brilliant Cut Pro** (sans) for nav, labels and headings; **Fancy Cut Pro** (serif) for
  running text. Two families.
- Five sizes on the homepage: 12, 14, 16, 22, 32 px.
- 12/18 uppercase, `0.8px` tracking (6.7 %); 14/24 uppercase, 0.7 px; 22/28 uppercase,
  0.88 px; 32/40 uppercase, 1.28 px (4 %); body 16/22 (1.375); small 14/20 (1.43).
- Weight contrast is low: 400 for labels and body, 600 only for headings.
- Headline scale is deliberately small. A 32 px h1 over a 1440 px hero is the strongest
  single proof that luxury does not shout.

### D. Colour and surface

White `#ffffff` is the page; photography supplies 66 % of the page height (4 × 810 + 607).
Text `#0d0d0d`, hairline `#dedede`, accent red `#C10016` used only for the active nav
underline and tab underline. Gold: none. Buttons are white/transparent, never filled.

### E. Grid and spacing

32 px side margins (content 1,362 px at 1440). Mega-menu grid: 6 tiles of 157 px with 20 px
gutters. Full-bleed imagery is edge-to-edge, no max width. Section rhythm: 810 px (0.90 vh),
607 px (0.67), 846 px appointment, 164 px service strip.

### F. Motion

- `all 0.2s ease-out` on 175 elements (the default interactive state).
- `background-size 0.3s ease-out` on 67 links — the underline draws, it does not fade.
- `color 0.3s ease` on 49; `transform 0.5s ease-in-out` on 21 (menu panels).
- Hero image `fea-scale-in 0.8s cubic-bezier(0.25,1,0.5,1)` — a slow settle, once.
- Mega menu fades in 0.4 s ease-out.
- No scroll-driven content animation. `html` has `scroll-behavior: smooth`.

### G. Navigation

Two-deck header: utility row (country, language, services, search) above the wordmark, then
8 top-level items (High Jewellery, Jewellery, Watches, Bags and Accessories, Home &
Stationery, Fragrances, The Maison, News), 12 px uppercase, 0.8 px tracking. Hover opens a
full-width white panel: a secondary tab row (All Collections, Rings, Bracelets, Necklaces,
Earrings, Engagement Rings, Wedding Bands, Cartier Jewellery, Advice and Services), six
collection tiles, a centred "View all collections" link, a hairline, then "BE INSPIRED" and
four editorial links. Active item gets a **2 px red underline**. Search is a magnifier in the
utility row, next to "SERVICES".

### H. Trust and service

A permanent utility bar carries the same-day delivery promise (Dubai, by 4 pm). Footer has
four columns — Customer, Our Company, Legal and Privacy, Follow Us — with Contact us, Call
now, FAQ, Track your order, Sitemap, Find a boutique, Careers, CSR, terms/privacy, plus
"Shop in: United Arab Emirates". The homepage's "Our Services" strip says client advisors
help with the Maison, creations or exclusive services. No certificate/warranty claim is
made on the homepage; do not attribute one to it.

---

## 3. Bulgari — bulgari.com/en-ae (`OBSERVED`)

### A. Structure

| Order | Block | Height (px) | Surface |
|---|---|---|---|
| 1 | Header (sticky) | 64 | white |
| 2 | Hero video — The Joy of Gifting | 900 (100 vh) | full-bleed video |
| 3 | Gifts for Her / Him / Personalise (tabs over one editorial image) | ~720 | image |
| 4 | Your Festive Selection — product carousel | ~1,122 (heading at 1,832; tiles 1,960–2,862) | `#223A5E` |
| 5 | A Special Visit — split 50/50 | ~1,015 | `#223A5E` |
| 6 | Bvlgari Gift Selection — 4 category tiles | 752 | `#223A5E` |
| 7 | Footer — Join the Bvlgari Universe + Seasonal Services + link columns | 893 | `#F3F2F3` |

Document 5,522 px. **Products in the first two viewports:** 0. The first price
(AED 13,700.00) sits at y = 2,522 → **2.8 viewports down**. **Verdict:** the only one of the
four that is a store on its homepage — but it still withholds the store for almost three
screens.

### B. Card anatomy

- Image 1:1, full-bleed inside the card; no border.
- Details block: `padding: 8px 16px 16px`, `gap: 4px`, **centred text**.
- Order: material ("Rose gold", 14/20, muted) → name (16/19.52, white) → price (14/20,
  white). No badge, no rating, no actions at rest.
- Card width 211 px in a 6-column grid; a featured tile spans 2 columns = 438 px.
- Card surface: a slightly lighter navy than the page, `border-radius: 12px`, no shadow.
- Product photography is shot **on the same navy as the page**, so the object appears to
  float without a card. This is the strongest single technique in the study.
- Hover: the tile's transitions are opacity 0.3 s and Chakra's 0.15 s state curve; no scale,
  no lift, no shadow observed.

### C. Type system

- One family: **Bulgari Type**, weights 300 and 400 only.
- Six sizes on the homepage: 14, 16, 18, 20, 24, 36 px.
- Display 36/43.92 (1.22), weight **300**; 24/31.92; 20/24; 18/26 (1.44); 16/19.52 (1.22);
  14/20 (1.43). Labels 14 px uppercase; the drawer adds 12 px.
- No letter-spacing on body; uppercase labels are not tracked (unlike Cartier/Pandora).
- Name and price are the same size (16 vs 14) — price is not emphasised. Cartier and
  Bulgari both refuse the "price as hero" convention.

### D. Colour and surface

`#223A5E` navy for the commerce half, `#F3F2F3` for the footer/light blocks, `#FFFFFF`
header, `#000000` text. Gold appears exactly once, in the drawer: "Festive Season Gifts" is
a **gradient text** `linear-gradient(to right, #CC9200, #E9CD6B)` with
`background-clip: text`. Not a fill, not a border — light through metal.

### E. Grid and spacing

40 px side margins; 6 columns of 211 px with ~16 px gutters (6 × 211 + 5 × 16 = 1,346 +
80 = 1,426). Featured 2-column tile 438 px. Category tiles 320 × 420 (3:4) with ~20 px
gutters. Section rhythm: 900 (1.0 vh), ~720 (0.8), ~1,122 (1.25), ~1,015 (1.13), 752 (0.84),
893 footer.

### F. Motion

`opacity 0.3s ease-in-out` on 147 elements; `0.15s cubic-bezier(0,0,0.2,1)` on 143
(Chakra's interactive default); `transform 0.3s`; hero media `opacity, transform 0.6s
ease-out` (9). No scroll-driven content animation.

### G. Navigation

No visible top-level row. A hamburger "Menu" at the left, centred wordmark, four icons at
the right (search, wishlist, account, bag). Click opens a **286 px left drawer**: Close,
then accordions — COLLECTIONS (Festive Season Gifts in gold gradient, Gifts, High Jewellery,
Jewellery, Watches, Bags & Accessories, Fragrances, Hospitality), INSIDE BVLGARI,
ARTSMANSHIP — and at the bottom Contact & Appointments, Services, Store Locator,
Hotels & Resorts. The page behind is blurred and darkened. Search is an icon top right.

### H. Trust and service

Footer is the service surface: "Join the Bvlgari Universe" newsletter, a **Seasonal
Services** row (Contact Hub, Store locator, Contact & Appointments, Book an Appointment),
then Customer Care (Order information, Services, Returns and exchanges, Track your order,
FAQ), About Bvlgari (Brand protection, Compliance and sustainability, People & Careers,
Accessibility, Fondazione), Privacy & Legal, country/language. The homepage itself also
carries "Premium gift boxes" only in Pandora's case — for Bulgari the service promise lives
in the last screen.

---

## 4. Pandora — ae.pandora.net/en (`OBSERVED`)

### A. Structure

| Order | Block | Height (px) | Surface |
|---|---|---|---|
| 1 | Header (transparent over hero; 96 px top area + 44 px nav) | ~140 | transparent → white on scroll |
| 2 | Hero video — Super Sale Starts Now | 855–900 | full-bleed video |
| 3 | Embrace What's Meant For You — split copy + product still | ~810 | neutral grey studio imagery |
| 4 | Discover all categories — 5 sale categories + collage | ~810 | `#000000` |
| 5 | Video — Meant For You, Meant For Now | ~810 | video |
| 6 | Video — New Day, New Deals | ~810 | video |
| 7 | Footer | 420 | white |

Document 4,640 px. **Products in the first two viewports:** 0 priced products; 5 category
links (Charms, Necklaces, Rings, Bracelets, Earrings — all "on sale") enter in V2.
**Verdict:** conversion-first. Sale is the first word, categories are the second, and the
product is reached by click, never listed with a price on the homepage.

### B. Card anatomy

There are no product cards on the homepage. The commerce unit is a **category block**: a
portrait image (533 × 634) plus one isolated product still (315 × 420) on a white panel,
with a 5-item category list at the left (16/26, active item underlined). One 315 px card,
one 533 px image, 64 px margins. Radius 0. No shadows.
Hero CTA: black rectangle ~155 × 56, 12 px uppercase, radius 0.
"Premium gift boxes available" sits with a 40 px gift icon at the lower left of the black
section — a service promise inside the merchandising block.

### C. Type system

- **GothamSSm** Book/Medium. One family.
- Eight sizes: 11, 12, 13, 14, 16, 18, 20, 40 px.
- Display 40/58 uppercase, weight **700** (1.45 line-height); body 16/26 (1.63);
  small 12/18; labels 11/20 with `0.6px` tracking; 12 px with `1px` tracking.
- The widest line-height in the study (1.63 body) paired with the heaviest display weight.

### D. Colour and surface

`#27251F` warm black text on `#FFFFFF`; the category band is pure `#000000`; the hero and
three campaign blocks are video. Sampled: 65 % white, 18 % black, 17 % hero media. Gold
exists only inside the product photography; the interface has no gold. The CTA is black —
the loudest button in the study, and the only filled black one.

### E. Grid and spacing

64 px side margins (the widest in the study). Category block: list column ~437 px, image
collage ~859 px. Section rhythm: 855–900 hero, ~810 per campaign block — an almost exact
0.9 vh cadence, deliberately repetitive because each block is a campaign, not a chapter.

### F. Motion

150 ms `cubic-bezier(0,0,0.2,1)` on 126 elements; 200 ms ease on 28; 300 ms
`cubic-bezier(0.3,0,0.7,1)` on 6. Video autoplay with pause/mute controls (60 × 60, lower
right). No scroll-driven content animation (the only `animation-timeline` hits are Chakra's
internal nav-overflow measurement).

### G. Navigation

9 items in a transparent bar over the hero: New & Featured, Explore By, Charms, Bracelets,
Necklaces & Pendants, Rings, Earrings, Gifts, Collections. A **full search field is always
visible** in the header centre, underlined, with a magnifier — Pandora is the only one of
the four that does this. Hover opens a white full-width panel (~430 px) with four columns:
a titled list with 40 px circular thumbnails, then **Category**, **Price** (Under 200 /
Under 400 / Under 600 / Over 600), and **Material** (Sterling silver, Gold-plated, Rose
gold-plated). Active item gets a 2 px black underline and the page behind is dimmed.

### H. Trust and service

Footer 420 px, five columns: Explore (6), Customer Service (Product & Care), About Pandora
(Company, Store Locator, Careers), My Account (Account, Pandora Club), About Us (Cookie
Policy, Privacy, Sitemap), then country/language and seven social links. In-page service
proof: "Premium gift boxes available"; "Discover all categories" with sale framing.

---

## 5. Comparison table, A–G

| | **Apple** | **Cartier** | **Bulgari** | **Pandora** |
|---|---|---|---|---|
| **A. Order** | Hero ×3 → promo ×6 → entertainment → footer | Hero ×4 → editorial → services → appointment → footer | Hero → tabbed editorial → product carousel → split → categories → footer | Hero → split → categories → 2 video campaigns → footer |
| **A. First 2 viewports** | 0 priced; 3 marketing tiles | 0 products; 2 editorial slides | 0 priced; first price at 2.8 vh | 0 priced; 5 category links |
| **A. Store or manifesto** | Manifesto + product marketing | Manifesto | Store (prices on home) | Conversion-first, category-led |
| **B. Card** | Image top 60 %, centred logo/headline, 1–2 pills; no border/radius/shadow | No product card; menu tile 157×140, name under, radius 0 | Image 1:1, centred material→name→price, radius 12, no shadow | No product card; category block + isolated still |
| **B. Image ratio** | Tile image ~60–65 % of 695×580 | 157×140 (1.12:1) | 1:1 | 315×420 (3:4) |
| **B. Name / price** | 24–40 px / 600 · no price | 12 px caps · no price | 16 px / 400 · 14 px | 16 px · no price |
| **B. Hover** | Colour only, 0.32 s | Underline draws, 0.3 s | Opacity 0.3 s | Not observable at rest |
| **C. Families** | SF Pro Display + Text | Brilliant Cut Pro + Fancy Cut Pro | Bulgari Type | GothamSSm |
| **C. Sizes on home** | 8 (56→12) | 5 (32→12) | 6 (36→14) | 8 (40→11) |
| **C. Display / body** | 56/60 + 17/25 | 32/40 + 16/22 | 36/43.9 + 14/20 | 40/58 + 16/26 |
| **C. Label** | 12 px, no caps, −0.12 px | 12 px caps, +0.8 px | 14 px caps, 0 | 11 px caps, +0.6 px |
| **D. Dominant surface** | `#f5f5f7` 68 % | White + 66 % photography | `#223A5E` 52 % / `#F3F2F3` | White 65 % / black 18 % |
| **D. Accent** | `#0071e3` 2 % | `#C10016` underline | Gold gradient text ×1 | None (black CTA) |
| **E. Margins / gutter** | 12 / 12 | 32 / 20 | 40 / 16 | 64 / 32 |
| **E. Columns** | 2 (promo) | 6 (menu) | 6 + 2-col feature | 1 list + collage |
| **F. Hover motion** | 0.32 s `cubic-bezier(.4,0,.6,1)` | 0.2 s ease-out | 0.15 s / 0.3 s | 150 ms `cubic-bezier(0,0,.2,1)` |
| **F. Media entrance** | Gallery crossfade | 0.8 s scale-in | 0.6 s opacity+transform | Video autoplay |
| **F. Scroll-driven** | None | None | None | None |
| **G. Nav items** | 11 + search + bag | 8 + utility row | 1 (Menu drawer) | 9 + inline search |
| **G. Mega menu** | Full-width dark, 3 cols, ~520 px | Full-width white, tabs + 6 tiles, ~520 px | 286 px left drawer | Full-width white, 4 cols, ~430 px |
| **G. Search** | Icon right | Icon in utility row | Icon right | Always-visible field |
| **H. Service proof** | Footer links + offer terms | Utility bar + footer | Footer Seasonal Services | Gift boxes + footer |

---

## 6. The common DNA — 10 rules all four follow

Each rule below is stated with the evidence that makes it a rule rather than a taste.

1. **The first screen is one idea, and it is an image.** Hero height: Apple 692/900
   (0.77 vh), Cartier 810 (0.90), Bulgari 900 (1.00), Pandora 855 (0.95). Copy is one
   headline, at most two lines of body, one action. Nothing is listed, priced or filtered
   in the first screen.

2. **No prices in the first two viewports.** Apple: none on the homepage at all. Cartier:
   none. Pandora: none. Bulgari: first price at y = 2,522 (2.8 viewports). Commerce begins
   after the world is established.

3. **Photography is 60–70 % of the page.** Cartier 3,847 px of imagery on a 5,850 px page;
   Bulgari ~3,585 of 5,550; Apple 9 image-led tiles (3 hero + 6 promo); Pandora 4 media
   blocks. The surface is the minority; the object is the majority.

4. **Two families, five to eight sizes, low weight contrast.** Families: 1–2. Sizes on the
   homepage: 5–8. Weights: 300–400 for text, 600–700 only for headings. No site uses more
   than three weights on the homepage.

5. **Labels are small and quiet — uppercase and tracked on three of four.** Cartier 12 px /
   +0.8 px (6.7 % of size); Pandora 11 px / +0.6 px (5.5 %); Bulgari 14 px caps, no
   tracking; Apple 12 px, no caps, −0.12 px. Nobody sets a label above 14 px; only Apple
   bolds its 12 px labels (600), and even then it is at caption scale.

6. **Cards are borderless and unshadowed; radius is 0 or 12 px.** Cartier 0, Bulgari 12,
   Apple 0, Pandora 0. No card shadow anywhere in the study. The card is defined by the
   image and the space around it, not by a container.

7. **Sections are 0.6–1.0 viewport tall, and service strips are short.** Editorial:
   607–900 px. Promo: 580 px. Service/footer: 420–893 px. No section is 2 viewports of
   empty surface.

8. **Margins are 12–64 px and there is no boxed 1200 px container.** Apple 12, Cartier 32,
   Bulgari 40, Pandora 64. Content either bleeds to the edge or sits inside a near-edge
   grid.

9. **Motion is a hover state plus one media entrance.** 150–320 ms for interaction,
   0.4–0.8 s for a hero image settle. Easing is `ease`, `ease-out`,
   `cubic-bezier(0.4,0,0.6,1)` or `cubic-bezier(0.25,1,0.5,1)`. **Zero scroll-scrubbed
   content** on all four.

10. **Service proof is persistent, specific, and low in the page.** Delivery (Cartier's
    same-day bar), returns (Bulgari "Returns and exchanges"), contact (all four), boutique/
    store locator (all four), brand protection (Bulgari), gift packaging (Pandora). It sits
    in the footer or a utility bar — never in the hero — and the footer is a service
    document, not a sitemap.

---

## 7. Where each differs

| Axis | Apple | Cartier | Bulgari | Pandora |
|---|---|---|---|---|
| **What the homepage is for** | Sell the product idea; the Store does the transaction | Publish the Maison; boutique/appointment does the transaction | Sell the collection directly | Convert a promotion into a category visit |
| **Type volume** | Medium; 8 sizes, SF at 56 px | **Quietest**: 5 sizes, 32 px h1 | Medium: 36 px at weight 300 | **Loudest**: 40/58 at weight 700, all caps |
| **Card / image treatment** | Full-bleed tile, copy inside the image | No cards; collection tiles in the menu | Product shot on the page's own navy | Isolated product on a white panel against black |
| **Surface strategy** | One grey + black bands | White gallery walls | Navy commerce, light service | White and black hard cuts |
| **Gold / accent** | None (blue action colour) | Red 2 px underline only | One gold-gradient text | No interface accent; black CTA |
| **Motion character** | Precise, 240–320 ms | Slow, 0.8 s image settle | Soft fades, 0.3–0.6 s | Fast, 150 ms |
| **Navigation** | 11 items, 3-column dark panel | 8 items, editorial panel with tiles | One drawer | 9 items, faceted panel with price bands |
| **Density** | 3 heroes + 6 promos | 6 editorial blocks | 18 products, 4 categories | 3 campaigns, 5 categories |

The useful summary: **Apple is a product-marketing page, Cartier is a magazine, Bulgari is a
jewellery shop with a magazine's manners, Pandora is a sale with a jewellery shop's
manners.** All four share the same restraint; they differ in where the commerce sits.

---

## 8. Design spec for Maihan Gems

This spec follows the DNA above and stays inside the existing house direction
(`docs/DESIGN_DIRECTION.md`: obsidian, gold-as-light, Cormorant, one idea per viewport).
It changes the *quantities* — type scale, photography share, card presence, motion budget —
not the concept.

### 8.1 Surfaces and colour

| Token | Value | Share of homepage | Use |
|---|---|---|---|
| `--mh-paper` | `#F7F4EC` | **62–68 %** | Default surface, catalogue, records, footer |
| `--mh-obsidian` | `#08121E` | **28–32 %** | Hero, Design Your Own, closing |
| `--mh-ink` | `#17140F` | — | Text on paper |
| `--mh-ink-muted` | `#5E574B` | — | Spec lines, captions on paper |
| `--mh-cream` | `#F7F3E8` | — | Text on obsidian |
| `--mh-cream-muted` | `#B9B3A7` | — | Captions on obsidian |
| `--mh-hairline` | `rgba(23,20,15,0.16)` | — | 1 px rules on paper |
| `--mh-hairline-dark` | `rgba(247,243,232,0.18)` | — | 1 px rules on obsidian |
| `--mh-gold` | `#C9A84C` | **≤ 3 appearances** | Light, never a field |

**Gold budget (hard limit, 3 uses on the homepage):**

1. A **2 px underline** on the active nav item (Cartier's red-underline pattern, in gold).
2. One **hairline** above the closing section (already exists).
3. One **gold-gradient text** moment at most, `linear-gradient(90deg,#CC9200,#E9CD6B)` with
   `background-clip:text`, following Bulgari's single use. Not a headline word.

Remove: the gold word inside the hero headline (all four headlines are single-colour), the
gold marquee band, gold nav text and gold chevrons (`#D4AF37`, `#E6C97A` as text).

**Surface rule:** never mix product-chase backgrounds. Dark-chase photography lives only
inside obsidian bands; light-field photography lives only on paper. A dark rectangle on
paper (or a white rectangle on obsidian) is a card, and cards are not the house style —
Bulgari's product photography is shot on the page's own navy for exactly this reason.

### 8.2 Type

Two families: **Cormorant Garamond** (display) and **Jost** (text/UI). **Delete JetBrains
Mono from the homepage** — it is a third voice and it forces 10 px labels.

| Step | Size / line-height | Ratio | Weight | Tracking | Use |
|---|---|---|---|---|---|
| Display 1 | **56 / 60 px** | 1.07 | 500 | −0.01em | Hero h1 only |
| Display 2 | **36 / 44 px** | 1.22 | 500 | −0.005em | Section h2 |
| Lede | **18 / 28 px** | 1.56 | 400 | 0 | One supporting sentence |
| Body | **16 / 26 px** | 1.63 | 400 | 0 | Paragraphs, records |
| Card name | **16 / 22 px** | 1.38 | 400 | 0 | Product name |
| Label | **12 / 18 px** | 1.50 | 500 | **+0.07em (0.84 px)**, uppercase | Spec lines, nav, eyebrows |
| Price / small | **14 / 20 px** | 1.43 | 400 | 0 | Price, captions, chips |

Seven steps. Two weights (400/500). No 10 px, no 11 px, no 22 px, no 115 px. The hero drops
from 115.2 px (8 vw at 1440) to 56 px — a 2.06× reduction — and the display-to-body ratio
falls from **5.8×** to **3.5×**, inside the observed 2.0–3.5× band.

Sentence case for display, as Apple and Bulgari do; Cartier and Pandora are the all-caps
exceptions. Uppercase is reserved for the label step only.

### 8.3 Product card

Order, top to bottom (values are illustrative; no record is implied):

```
┌──────────────────────────────┐
│  IMAGE  1:1 (stone)          │   radius 0 · no border · no shadow
│  or 4:5 (set piece)          │   background = the photo's own field
├──────────────────────────────┤
│  2.41 ct · SAPPHIRE · CEYLON │   12/18 label, #5E574B, uppercase, +0.07em
│  Ceylon Sapphire Solitaire   │   16/22 Cormorant, #17140F
│  $4,850                      │   14/20 Jost, tabular-nums
│  ● VERIFIED · REPORT         │   12/18 label; dot, not gold
└──────────────────────────────┘
```

- Padding: image 0; text block `padding-top: 12px`; card `padding: 0`. No inner box.
- Gap between spec / name / price / evidence: 4 / 6 / 8 px.
- **Every card answers the three questions** in `DESIGN_DIRECTION.md` §8.4: what it is
  (name + spec), what it costs (price or an honest "Price on request"), what the evidence
  is (`VERIFIED` / `OBSERVED` / `INFERRED` with the report reference).
- If a field is not in the record: omit the line. Never print "—" as a price.
- Hover: name underline draws over 200 ms `ease-out`; image opacity to 0.96 over 300 ms.
  **No scale, no lift, no shadow.** (Bulgari: opacity 0.3 s; Cartier: underline 0.3 s;
  neither scales.)
- Grid variant: 4 columns at 1440 (card 322 px), 3 at 1024, 2 at 768, 1 at 390.

### 8.4 Grid

- 12 columns, `max-width: 1360px`, gutter **24 px**, side margin **40 px** at ≥ 1280.
  (Between Cartier's 32 and Bulgari's 40; Pandora's 64 is too wide for a 4-up grid.)
- Product grid: 4 × 322 px with 24 px gutters → 4 × 322 + 3 × 24 = 1,360.
- Category rail: 3 × 437 with 24 px gutters.
- Full-bleed editorial: edge to edge, no max width, 21:9 or 2:1.
- No card grid inside a visible container. No background panel behind a grid.

### 8.5 Section rhythm and page order

Three section heights only, so rhythm varies without becoming a template:

| Type | Height | Used by |
|---|---|---|
| Hero | **810 px (0.90 vh)** | Hero |
| Editorial | **560–760 px** | Category rail, collection, featured pieces, DYO, record, closing |
| Service strip | **420–500 px** | Service row, footer |

Proposed homepage order (nine sections, six of them different *types*):

1. **Hero** — 810 px, one stone full-bleed right, one line 56 px, search. Keep the
   composition; remove two of the three gradients.
2. **Category rail** — 3 tiles: Loose stones / Matched pairs / Settings. 437 × 546 (4:5),
   label under. This is the Pandora/Bulgari "categories in screen 2" move.
3. **The stone and the record** — one 2:1 full-bleed image (existing collection section).
4. **Featured pieces** — 4 cards with real prices and evidence chips. This is the commerce
   layer every one of the four has by screen 3.
5. **Design your own** — obsidian, one 3:4 image, one line, one action.
6. **Record / certificate** — split, real fields, evidence labels.
7. **AI gemologist** — a **service strip**, not a full section: one line, one input entry,
   one honest refusal note. 420 px.
8. **Service row** — four factual promises + hairlines: insured delivery · returns ·
   certificate with every stone · private viewing. 420 px.
9. **Closing** — obsidian, one line, one CTA, gold hairline.

### 8.6 Motion

| Event | Duration | Easing | Property |
|---|---|---|---|
| Link / nav hover | **150 ms** | `cubic-bezier(0.4,0,0.6,1)` | colour, underline |
| Card hover | **200–300 ms** | `ease-out` | opacity, background-size |
| Arrow nudge | **240 ms** | `cubic-bezier(0.16,1,0.3,1)` | translateX 4 px |
| Hero media entrance (once, on load) | **600 ms** | `cubic-bezier(0.25,1,0.5,1)` | opacity 0→1, scale 1.03→1 |
| Mega panel | **200 ms** | `ease-out` | opacity, 8 px translate |

**Remove:** scroll-driven `blur(8px)` + `translateY(28px)` on every section; the 12 s
breathing radial light; the 90 s marquee. None of the four has scroll-scrubbed content, and
a blur on text is a legibility cost with no luxury precedent in the study. If a section
entrance is kept, it is a one-time 400 ms opacity + 12 px rise with **no blur**, triggered
once, and off under `prefers-reduced-motion`.

### 8.7 Navigation

- One bar, **72 px**, sticky; optional 36 px utility strip above it for currency/language
  (total 108 px — under Cartier's 212 px and within the observed 44–212 range).
- **8 items maximum**: Gemstones · Jewellery · Settings · Design Your Own · The House ·
  Journal, plus search, account, bag. (Six is fine; the rule is "short labels, one row".)
- Nav type: **12 px uppercase, +0.07em, weight 500, Jost** — not 13 px EB Garamond at
  +0.17em. Serif nav is a third type voice the four never use.
- Mega menu: full-width white panel, **3 columns** (by category / by stone or price / by
  evidence or service), 40 px padding, 12 px links, 1 px hairline top, page dimmed with
  `rgba(8,18,30,0.32)`, 200 ms fade. Active item: **2 px gold underline** (gold use #1).
- Search: keep the hero search (Pandora keeps a field in the header; the other three use an
  icon). Add an icon in the bar for every other route.

### 8.8 Footer and service

Target height **520–680 px** (Cartier 447, Pandora 420, Bulgari 893).

1. **Service row** across the top, 4 items, 14 px, separated by hairlines: insured delivery ·
   returns window · certificate/appraisal with every stone · book a private viewing. Each
   must be a real policy; if it is not decided, it does not ship.
2. **Four link columns** (currently three): The collection · The house · Client care ·
   Service & contact.
3. **Brand block** with the evidence statement (keep — it is Maihan's differentiator; none
   of the four states evidence status anywhere).
4. **Base row**: copyright, country/currency, legal, social.

### 8.9 Contrast check (computed, WCAG 2.2)

| Pair | Ratio | Verdict |
|---|---|---|
| `#17140F` on `#F7F4EC` | ~16.9 : 1 | AAA |
| `#5E574B` on `#F7F4EC` | **6.5 : 1** | AA |
| `#F7F3E8` on `#08121E` | ~17.0 : 1 | AAA |
| `#B9B3A7` on `#08121E` | **9.1 : 1** | AAA |
| `#C9A84C` on `#08121E` | **8.3 : 1** | AAA |
| `#C9A84C` on `#F7F4EC` | **2.1 : 1** | **fails — never do this** |

The last row is the operational consequence of "gold is light": gold text is legal on
obsidian and illegal on paper. It may be a 1 px rule or a 2 px underline on paper, never a
glyph.

### 8.10 What not to copy

- Cartier's 32 px h1 works because the photography is 16:9 cinema and the wordmark carries
  the brand. Without that image quality, 32 px reads as a blog.
- Pandora's 40/58 all-caps is a sale voice. It is incompatible with an evidence-led house.
- Bulgari's 6-column 211 px card only works because the objects are photographed on the
  page's own navy. With mixed photography it becomes a marketplace.
- Apple's 12 px gutters are a device-screen decision, not a luxury one; at 1440 they read as
  an app, not a house.
- None of the four uses a marquee, a blurred text entrance, or an ambient infinite light.
  Do not import those as "premium motion".

---

## 9. Maihan's current homepage against the 10 rules

Source read (read-only): `apps/web/src/app/(storefront)/page.tsx`,
`apps/web/src/styles/home-v11.css`, `apps/web/src/app/storefront-craft.css`,
`HomeHero.tsx`, `CollectionSection.tsx`, `StorefrontHeader.tsx`, `StorefrontFooter.tsx`.

Measured at 1440: statement `clamp(3rem, 8vw, 8rem)` → **115.2 px** at 8 vw, line-height
1.02, tracking −0.02em. Section padding `clamp(7rem, 14vh, 11rem)` → **126 px** at 900 vh.
Grid `max-width: 1360px`, gutter `clamp(20px, 4vw, 56px)` → **56 px** at 1440.
Nine sections: hero, marquee, collection, atelier, DYO, certificate, gemologist, try-on,
closing.

| # | Rule | Current homepage | Verdict | Fix |
|---|---|---|---|---|
| 1 | One idea per viewport, image-led | 100 svh hero, one line, one search; image is 66 % wide and heavily scrimmed | **Partly** | Keep the composition; let the stone read (one scrim, not three gradients) |
| 2 | No prices in the first two viewports | No prices anywhere on the homepage | **Complies** | Keep — but add priced cards by screen 3 (rule 5) |
| 3 | Photography 60–70 % of the page | 6 section images + 1 hero still, but three are half-width (atelier, certificate, try-on); media covers roughly 40 % of page **area**, against 60–70 % on the four | **Violates** | Add the category rail, featured pieces and a 2:1 editorial; target ≥ 55 % media area |
| 4 | Two families, 5–8 sizes, 2–3 weights | 3 families (Cormorant, Jost, JetBrains Mono); ≥ 10 sizes including 10 px mono and 115 px display | **Violates** | Adopt the 7-step scale in §8.2; delete mono from the homepage |
| 5 | Labels 11–14 px, tracked, quiet (caps on three of four) | 12 px caption ✓, 13 px action ✓, but 10 px mono `dt` and 13 px/+0.14em (1.8 px) | **Partly** | Label 12/18, +0.07em; delete the 10 px step |
| 6 | Borderless card, image→name→price, radius 0–12, no shadow | No product card on the homepage at all; `pieces` is built and reduced to one atelier image | **Violates by omission** | Ship the card in §8.3 and the featured grid in §8.5 |
| 7 | Section rhythm 0.6–1.0 vh; service strips short; varied | All content sections use the same statement + image + action recipe at 126–176 px padding; no service strip | **Violates (uniform rhythm)** | Introduce the three section types and the nine-section order in §8.5 |
| 8 | Margins 12–64, gutter 12–24 | 56 px gutter, 1360 max | **Complies (edge of band)** | Reduce gutter to 24–40 px so the grid reads edge-to-edge |
| 9 | Short hover/entrance motion; no scroll-scrub | Scroll-driven `blur(8px)+translateY(28px)+scale(.985)` on every `.v11-enter`; media blur(10px)+scale(1.06); 90 s marquee; 12 s ambient light | **Violates** | Remove scroll blur + marquee + ambient loop; keep 150–300 ms hover and one 600 ms hero entrance |
| 10 | Service proof in the footer and a utility bar | Footer has brand, 3 link columns, journal form, evidence note, legal — **no delivery, returns, certificate or viewing promise** | **Violates** | Add the 4-item service row and a 4th footer column (§8.8) |

### Additional deltas worth naming

| Observation | Evidence | Consequence |
|---|---|---|
| **Headline is 2× the category ceiling** | 115.2 px vs Apple 56, Bulgari 36, Cartier 32; ratio to body **5.8×** vs 2.0–3.5× | It reads as an editorial poster, not a house. Cap at 56. |
| **Gold is used 6+ times** | hero word, marquee band, nav active text, chevrons, closing hairline, closing CTA border | The study's ceiling is 1 text moment (Bulgari) or 1 underline (Cartier). Cut to 3. |
| **Three gradients in the hero** | two `linear-gradient` layers + one radial `mh6-hold`; each of the four uses a single legibility device (scrim, bottom gradient or solid field) | One light source, one gradient. |
| **Nav is a serif at +0.17em** | 13 px EB Garamond, uppercase, 2.2 px tracking; Cartier 12 px/+0.8 | Serif nav + wide tracking is a third voice. Use Jost 12/+0.07em. |
| **Nav only exists at ≥1366 px** | `hidden min-[1366px]:flex` on the row; below that the header shows the mobile drawer | At 1280–1365 a desktop gets a phone menu. Pick one pattern per breakpoint and document it. |
| **The evidence layer is unique** | INV-07 note in the footer; no equivalent on any of the four | This is the differentiator. Keep it, and put it on the card. |

### What is already right (keep)

1. **Paper/obsidian alternation** — matches the two-surface discipline of all four.
2. **No borders, no shadows, no card chrome** — matches the study's card rule.
3. **Edge-to-edge grid with a 1360 max** — inside the observed 12–64 margin band.
4. **One action per section** — Cartier/Bulgari both run one CTA per editorial block.
5. **The evidence statement** — none of the four can say what Maihan can say. It should
   move from the footer note onto the product card, where the buying decision happens.

---

## 10. Acceptance numbers for the rebuild

A page passes this study when, at 1440 × 900:

- [ ] Hero is 810 ± 20 px; exactly one headline, ≤ 2 lines of body, one action.
- [ ] No price appears above y = 1,800.
- [ ] Media (image/video) covers ≥ 55 % of total page **area**.
- [ ] Type uses exactly 2 families and ≤ 7 sizes; the largest is ≤ 56 px.
- [ ] Label step is 12/18, uppercase, 500, +0.07em; nothing below 12 px.
- [ ] Every product card has image → spec → name → price/on-request → evidence.
- [ ] Card radius is 0 or 12; card shadow is `none`; card border is `0`.
- [ ] Side margin 40 px, gutter 24 px, grid max 1360 px.
- [ ] Section heights come from {560–760, 810, 420–500} only; no two adjacent sections
      share the same recipe.
- [ ] Motion: no scroll-driven property, no blur on text, no marquee, no infinite ambient
      loop. Longest entrance ≤ 600 ms.
- [ ] Gold appears ≤ 3 times, never as a glyph on paper.
- [ ] Footer contains a 4-item service row and 4 link columns.

---

## Appendix A — raw measurements

| Metric | Apple | Cartier | Bulgari | Pandora |
|---|---|---|---|---|
| Document height | 6,028 | 5,857 | 5,522 | 4,640 |
| Header height | 114 (70 banner + 44 nav) | 212 | 64 | ~140 |
| Header position | sticky | sticky | sticky | absolute over hero |
| Hero height | 692 | 810 | 900 | 855 (video) in a 900 section |
| Hero ratio | 2.08:1 | 16:9 | 100 vh | ~1.67:1 |
| First price (y) | none | none | 2,522 | none |
| Distinct type sizes | 8 | 5 | 6 | 8 |
| Largest type | 56 | 32 | 36 | 40 |
| Smallest label | 12 | 12 | 14 | 11 |
| Side margin | 12 | 32 | 40 | 64 |
| Gutter | 12 | 20 | 16 | 32 |
| Card radius | 0 | 0 | 12 | 0 |
| Card shadow | none | none | none | none |
| Scroll-driven rules | 0 | 0¹ | 0 | 0¹ |
| Hover duration | 0.24–0.32 s | 0.2–0.3 s | 0.15–0.3 s | 0.15–0.2 s |
| Media entrance | 0.24 s | 0.8 s | 0.6 s | autoplay |

¹ Cartier's 3 `animation-timeline` hits belong to the Adyen checkout widget; Pandora's 3 are
Chakra's internal nav-overflow measurement. Neither animates page content.

## Appendix B — screenshots

Saved during the session under the tool's temp folder (`brand-analysis/`):

| File | What it shows |
|---|---|
| `apple-hero.png` | Apple hero, Black Friday, 1440 |
| `apple-second2.png` | Apple iPhone tile |
| `apple-promo.png` | Apple 2-column promo grid, 12 px gutters |
| `apple-mega.png` | Apple Mac mega panel |
| `cartier-hero.png` | Cartier hero, 8-item nav, 3-deck header |
| `cartier-s2.png` | Cartier slide boundary + outline CTA |
| `cartier-s3b.png` | Cartier A Final Flourish, bottom-anchored copy |
| `cartier-mega.png` | Cartier Jewellery panel, collection tiles |
| `bulgari-hero.png` | Bulgari 100 vh video hero |
| `bulgari-s2.png` | Bulgari tabbed editorial (active/inactive 36 px) |
| `bulgari-s3.png` | Bulgari product cards + split editorial |
| `bulgari-gifts.png` | Bulgari 4 category tiles, navy |
| `bulgari-menu.png` | Bulgari drawer, gold-gradient seasonal link |
| `pandora-clean.png` | Pandora transparent header + search field |
| `pandora-s2c.png` | Pandora split "Embrace" section |
| `pandora-cats.png` | Pandora black category band + collage |
| `pandora-mega.png` | Pandora faceted mega panel (Category / Price / Material) |

---

*End of report. No implementation was performed. The only file written is this document.*
