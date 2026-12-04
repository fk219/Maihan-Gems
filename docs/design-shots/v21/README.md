# v21 console: one chrome for the admin and the vendor

Phase 6 is the last two surfaces. The admin console and the vendor portal now
sit on the same chrome, the same ledger table, the same KPI and the same form
primitives as each other and as the storefront page theme. No fetch, repository
call, authorisation gate or business rule was touched. Measured on the
production build (`next start`, `DATABASE_URL` unset) at 320, 390, 768 and 1440.

The brief for this phase: one sidebar pattern, one capsule header, one content
frame on the storefront's gutters and rhythm, one table, one KPI, one set of
form primitives, status that never relies on colour, a real phone layout, and
tokens only.

---

## 1. What was built

| Surface | File | Role |
|---|---|---|
| Console theme | `apps/web/src/styles/console-v21.css` | The whole presentation layer: chrome, frame, ledger, KPI, forms, status, drawer, skeleton, state sheet. Loaded after `portal-premium.css` by both routes. |
| Loading shell | `apps/web/src/components/mgh/operator/ConsoleSkeleton.tsx` | Reserves the rail, the capsule, the section head, the KPI row and six table rows with Skullet bones. |
| State sheet | `apps/web/src/components/mgh/operator/ConsoleStateSheet.tsx` | A static, noindex rendering of the same chrome and components with sample values, so the landing state can be measured without a session. |
| Sheet routes | `apps/web/src/app/console-preview/page.tsx`, `.../vendor/page.tsx` | `/console-preview` and `/console-preview/vendor`, both static (`○`), noindex, no data call. |
| Admin | `apps/web/src/components/mgh/operator/AdminConsoleApp.tsx` | Presentation and shell structure only. |
| Vendor | `apps/web/src/components/mgh/operator/VendorPortalApp.tsx` | Presentation and shell structure only. |
| Primitives | `apps/web/src/styles/maihan-system.css` (`phase6:primitives`) | `mi-field--sm`, `--area`, `--search`, `--mono`, and `mi-checkbox`: the field's density variants, not a second field. |
| Token gate | `apps/web/scripts/v21-token-scan.mjs` | `token-scan: clean`. |
| Console gate | `apps/web/scripts/v21-console-audit.mjs` | axe, overflow, chrome values, hover inset, sticky column, gated redirects; writes `audit.json`. |

The mounted consoles already spoke the system's class names (`.portal-btn`,
`.portal-input`, `.portal-card`). They now consume the primitives' recipes
through those names, the pattern ADR-030 established: `.portal-btn` and
`.mi-btn`, `.portal-input` and `.mi-field`, `.portal-stat` and `.mi-kpi`, and
`.portal-empty` and the `mp-state` recipe are declared together, so there is one
recipe and two selectors rather than a second theme. Empty states were replaced
with the actual `EmptyState` component (21 sites), and the loading state is the
actual Skullet-backed skeleton.

---

## 2. Screens and the shell each one uses

Both consoles render one shell pattern: `.portal-shell` > `.portal-sidebar` +
`.portal-main` (`.portal-top` capsule + `.portal-section` frame). The only
difference between the two is the brand eyebrow, the rail items and the data
inside the frame.

| Console | Screen (tab) | Shell / state | Verified |
|---|---|---|---|
| Admin | Overview (dashboard) | Shared shell, KPI row, takings chart, tiles, feed, EmptyState, ConsoleSkeleton on the session probe and the first data load | Session-gated; state sheet measured |
| Admin | Inventory (catalogue list + bulk edit: publish / hide / archive) | Shared shell, ledger table, selection bar, EmptyState, sticky first column | Session-gated |
| Admin | Orders (list + order dossier) | Shared shell, ledger table, KPI, Notice | Session-gated |
| Admin | Vendors (list + partner dossier + onboarding) | Shared shell, ledger table, KPI, form primitives, Notice | Session-gated |
| Admin | Submissions (moderation) | Shared shell, ledger table, EmptyState | Session-gated |
| Admin | Discounts | Shared shell, ledger table, form primitives, EmptyState | Session-gated |
| Admin | Certificates | Shared shell, ledger table, EmptyState | Session-gated |
| Admin | Leads | Shared shell, cards, EmptyState | Session-gated |
| Admin | Settings | Shared shell, form primitives, Notice | Session-gated |
| Admin | Help | Shared shell, static content | Session-gated |
| Admin | Audit log | Shared shell, ledger table, EmptyState | Session-gated |
| Vendor | Overview (dashboard) | Shared shell, KPI row, feeds, EmptyState, ConsoleSkeleton on the session probe | Session-gated; state sheet measured |
| Vendor | Sales (analytics) | Shared shell, KPI row, chart, EmptyState | Session-gated |
| Vendor | My Submissions | Shared shell, cards, house-feedback Notice, EmptyState | Session-gated |
| Vendor | Live Inventory (products) | Shared shell, card grid, bulk actions, EmptyState | Session-gated |
| Vendor | Add Product | Shared shell, form primitives, Notice | Session-gated |
| Vendor | Settings | Shared shell, form primitives, API-key Notice | Session-gated |

### The brief's list against this branch

The phase brief names seven admin screens and five vendor screens. Four admin
items and two vendor items do not exist as routes in this branch, and were not
invented:

| Named screen | State in this branch |
|---|---|
| CMS pages | No route, no component. |
| Migration (batches + conflicts) | The API exists (`src/api/admin/governance-handlers.ts`, route table). No UI route imports it. |
| Derived identities | The API exists (`governance-handlers.ts`). No UI route imports it. |
| Catalogue bulk edit (standalone) | Does not exist standalone. Bulk publish / hide / archive is implemented inside Inventory and is themed there. |
| Vendor orders | No route or tab. The vendor portal has no order surface. |
| Vendor statement | No route or tab. |
| Certificate decisions | `AdminCertificateDecision.tsx` exists but no route imports it; the live Certificates tab is themed. |
| Bulk catalogue / conflict / derived-identity panels | `components/admin/{AdminBulkCatalogue,AdminConflictResolution,AdminDerivedIdentityActions}.tsx` exist but are unmounted (verified by the import graph). Bringing them online would add routes and data calls, which this phase forbids. |

---

## 3. The chrome, as built

```
.portal-shell                     paper stage, 12 px inset (10 px on a phone)
  .portal-skip                    first tab stop, visible on focus only
  .portal-sidebar                 248 / 76 px navy capsule
    .portal-brand                 gold mark, Montserrat name, gold eyebrow,
                                  collapse control (aria-expanded)
    .portal-nav                   group heads, 44 px rows, ink active pill
    .portal-sidebar__footer       identity + user menu
  .portal-main
    .portal-top                   sticky capsule, 56 / 64 px, blur, crown line
    .portal-section               1280 max, 20/32/48 gutters, 48/64/96 rhythm
    .portal-foot                  the same frame, closing line
```

**The rail.** 22 px radius (`--mi-r-sidebar`) on navy-deep, a 1 px gold hairline
around it and a masked gold crown line on the top edge. Rows are 44 px and
pill-shaped. The active destination is an **ink pill**: `--mi-navy` with a 1 px
gold inset hairline, white label and a gold-soft icon. Gold appears once as a
fill, in the brand mark. Group heads are 8.5 px tracked caps at 64 % of the
on-ink colour. The rail collapses to 76 px; every icon-only destination keeps
its name through `aria-label`, and the collapse control carries
`aria-expanded`.

**The header.** A capsule, not a bar: sticky at 12 px (8 px on a phone), 56 px
below 768 and 64 px above, blurred paper
(`backdrop-filter: blur(14px) saturate(1.1)`), one hairline and one crown line.
Its content is inset by the same 20/32/48 gutters as the frame, so the crumb
aligns with the page title under it. At 320 and 390 the crumb and the theme
switch give way; the menu, the palette trigger, notifications and the one action
remain, the action as a 44 px icon with an `aria-label`.

**The frame.** 1280 px max width, 20 / 32 / 48 px gutters and 48 / 64 / 96 px
block rhythm, the exact scale `maihan-pages.css` uses for `PageShell`. A control
row (`Filters`, `Export`) takes the small gap (16/20/24) before the block it
belongs to; major blocks take the page rhythm.

**Measured at runtime** (`audit.json`, every width):

| Value | 390 | 768 | 1440 |
|---|---|---|---|
| Sidebar radius | 22 px | 22 px | 22 px |
| Nav row height | 44 px | 44 px | 44 px |
| Header height | 56 px | 64 px | 64 px |
| Header position | sticky | sticky | sticky |
| Header backdrop | `blur(14px) saturate(1.1)` | same | same |

---

## 4. The table, as built

One ledger for every table in both consoles (inventory, orders, vendors,
submissions, discounts, certificates, audit):

- Header cells: `--mi-fs-label` (**8.5 px**), 700, `--mi-track-label`
  (0.12 em), uppercase, muted, over a **1 px gold hairline**
  (`--mi-gold-line`, measured `rgba(201, 168, 76, 0.32)`).
- Body cells: **12 px** (`--mc-fs-cell`), 1.5 line-height, tabular lining
  numerals, hairline row separators.
- Numbers: `.num` / `[data-num]` right-align and keep tabular figures. Money is
  `Intl.NumberFormat('en-US', { style: 'currency', … })` in both files; no
  string concatenation for a price.
- Row hover: a **4 % gold wash mixed into the plate** plus a **2 px gold inset**
  on the first cell. Measured inset: `rgb(201, 168, 76) 2px 0 0 0 inset`; the
  hover screenshot shows the wash.
- `scope="col"` on every header (51 headers across the admin tables).
- The wrapper is the horizontal scroll container, is keyboard-focusable
  (`tabIndex={0}`) and, at ≤ 900, the identifying column is `position: sticky`
  with `[data-sticky]`. Measured at 390: table scrolled to 120 px, wrapper left
  30 px, sticky cell left 31 px, so the cell held its column while the rest
  moved.
- At 320 and 390 the table does not widen the page: page overflow is 0/0.

---

## 5. The KPI, as built

One recipe, three selectors: `.mi-kpi`, `.portal-stat`, `.portal-kpi`.

| Role | Token | Measured |
|---|---|---|
| Label | `--mi-fs-label` | 8.5 px, 700, 0.12 em, uppercase, muted |
| Figure | `--mi-fs-display` | 26 px Montserrat 600, tabular lining numerals, -0.01 em |
| Note | `--mi-fs-meta` | 11 px muted; one note only, never a second delta |

The overview's four pastel tiles (gold / butter / sky / mint) were reduced to
one plate with a gold icon wash, so a KPI's colour no longer encodes its kind.

---

## 6. Forms, empty and loading

- **Form primitives.** `.portal-input` / `.portal-select` / `.portal-textarea`
  and the shared `.mi-field` read one recipe: 44 px minimum, 12 px radius, a
  boundary at 46 % ink (3:1 against the plate), gold focus border with a 3 px
  ring. `.portal-label` and `.mi-label` are the same 10 px tracked label.
  `.portal-btn` and `.mi-btn` are one recipe: 44 px pill, 11 px/800 tracked
  caps, gold gradient primary, hairline secondary, negative danger.
  `.portal-notice` and `.mi-notice` are one recipe and keep
  `role="alert"` / `role="status"` on the component.
- **Empty.** 21 sites in the two consoles now render the actual `EmptyState`
  (`mp-state`): title, one honest sentence, optional action. The decorative
  empty icon was removed.
- **Loading.** `ConsoleSkeleton` reserves the rail, the capsule, the section
  head, four KPI boxes and six 44 px rows. Bones are Skullet's through the
  design-system `Skeleton`; the wrapper owns `aria-busy` and the one
  announcement. It renders on the session probe and, in the admin console, until
  the first catalogue read resolves, so a shell of zeroed KPIs is never painted.
- **At 320/390.** The skeleton drops to one KPI column and two table columns; no
  layout shift when the data lands.

---

## 7. Status is never colour-only

Every status is a chip with the human label (`statusLabel`) inside it. The one
place that relied on a colour signal alone was the mobile timeline: at ≤ 640
`.portal-tl__status` was `display: none`, leaving an amber/green dot with no
word. It now stays visible at 8.5 px tracked caps in every viewport. The status
text colours are mixed toward the ink (`62 % positive`, `58 % warning`, `68 %
negative`), which is what makes them pass 4.5:1 on both the light plate and the
dark plate.

---

## 8. Mobile

- The rail becomes a drawer at ≤ 900: fixed, off-canvas, 248 px, same 22 px
  capsule, scrim at 42 % navy with a 2 px blur.
- The drawer closes on Escape and returns focus to the menu button; the trigger
  carries `aria-expanded` and `aria-controls="portal-nav"`, and the rail has the
  matching `id`.
- No bottom dock exists in either console, so none was added. The brief said
  "if one already exists".
- Tables scroll inside their card and keep the first column; the page itself
  has zero horizontal overflow at 320, 390, 768 and 1440.
- Screenshots at 390 include the drawer state; the static sheet needs one
  injected style to open it, so the drawer capture is produced after every
  measurement and is marked as a forced state.

---

## 9. Tokens

`node apps/web/scripts/v21-token-scan.mjs` → **`token-scan: clean`**, 0 hits.

Scope: the whole of `console-v21.css`, the `phase6:primitives` block of
`maihan-system.css`, and every inline `style={{ … }}` in the two mounted
consoles and the loading shell. A declaration may hold a raw value only when it
declares a custom property. Colour, radius, shadow, duration and font size in a
normal declaration must read a token. Inline styles are allowed only when they
read `var(...)`; a bare `0` is absence, not a designed value; the reduced-motion
`0.01ms` stop is the system contract, not a duration choice.

The console's own tokens (`--mc-*`) are declared once in `.portal-shell` and
flip as a set in `[data-portal-theme="dark"]`; they alias `--mi-*` wherever the
system owns the value. The four paper values the storefront page theme owns are
restated in that one token block because the console does not load
`maihan-pages.css`.

---

## 10. Measured gates

| Gate | Result |
|---|---|
| `pnpm --filter @maihan/web run typecheck` | **0** (exit 0) |
| `pnpm --filter @maihan/web run build` with `DATABASE_URL` unset | **0** (exit 0); `/console-preview` and `/console-preview/vendor` are static (`○`) |
| `pnpm --filter @maihan/web run test` | **618 passed / 21 skipped** (no regression) |
| `node scripts/check-slop.mjs` | **clean** (exit 0) |
| `node apps/web/scripts/v21-token-scan.mjs` | **clean**, 0 hits |
| axe WCAG 2.0/2.1/2.2 A+AA, 4 states × 4 widths | **0 nodes** (16/16 clean) |
| Horizontal overflow, same 16 | **0 px** (document and body) |
| Console errors, same 16 | **0** |
| Screenshots | 12: four states at 390/1440, plus two drawer states and two hover states |

The four states: `/admin/login`, `/vendor/login`, `/console-preview`,
`/console-preview/vendor`. The first two are the real static doors; the last two
are the state sheet that renders the shared chrome without a session. axe also
reports 0 on the state sheet at 320 and 768, where no screenshot is taken.

`/admin` and `/vendor` were requested with no session: both land on their doors
(`/admin/login`, `/vendor/login`) instead of rendering a console, which is the
authorisation gate doing its job and the reason the mounted screens cannot be
audited on this build.

**Bundle note (pre-existing, not this phase).** `check-bundle-budgets.mjs`
still fails the category page at 185.4 KB gzip against the 170 KB SoT budget;
the product page passes at 186.2 KB against 190 KB. The category-page failure is
documented at v17 (185.3 KB, up from 182.9) and is on storefront route chunks
that this phase does not import. Admin and vendor are not part of that budget.

---

## 11. Screens that could not be verified, and why

All 17 mounted screens in §2 are **session-gated**. `/admin/**` requires a live
session whose user carries an administrative role; `/vendor/**` requires a live
session **and** a vendor membership. With `DATABASE_URL` unset there is no
session store, so the server redirects before the client console mounts. They
could not be screenshotted or axe-audited here, and no blank capture was
substituted.

What *was* verified for those screens:

1. The same chrome, KPI, table, form, empty and skeleton recipes they render are
   measured on `/console-preview` at four widths, where the class names and the
   component structure are identical.
2. The mounted components compile and build (typecheck 0, build 0), their 618
   tests pass, and the presentation diff contains no fetch, repository,
   authorisation or business-rule change.
3. The gate itself is measured: `/admin` → `/admin/login`, `/vendor` →
   `/vendor/login`.

The four brief-named screens in §2 that do not exist (CMS pages, migration,
derived identities, vendor orders / statement) could not be verified for a
different reason: there is nothing to render. Their APIs or panels exist, but
no route mounts them. They were not invented for a screenshot.

Not measured on any state:
- real-session behaviour (a live database and an operator login were outside
  this phase's environment);
- the dark theme at runtime (tokens flip as a set; axe was run on the light
  state only, since the theme toggle is inside the session-gated shell);
- vendor specific data states (dossier, certificate upload) beyond the shared
  component states on the sheet.

---

## 12. Evidence files

| File | What it is |
|---|---|
| `audit.json` | 16 measured state/width rows: axe, overflow, console errors, chrome values, hover inset, sticky column, gated redirects. |
| `admin-login-{390,1440}.png` | The real admin door. |
| `vendor-login-{390,1440}.png` | The real vendor door. |
| `console-admin-{390,1440}.png` | The admin state sheet, full page. |
| `console-vendor-{390,1440}.png` | The vendor state sheet, full page. |
| `console-*-390-drawer.png` | The drawer state, forced after measurement. |
| `console-*-1440-hover.png` | The ledger row hover: 4 % gold wash + 2 px inset. |
