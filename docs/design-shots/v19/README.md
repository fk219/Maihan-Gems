# v19 account and authentication: one door, one atelier

Phase 4 of the page theme. The account dashboard and the three sign-in
surfaces now sit on the same shells, primitives and tokens as every converted
route, and one `AuthShell` renders every door. Order history reads as the cart
reads, so the account and the funnel feel like one product. Measured on the
production build (`next start`, `DATABASE_URL` empty) at 320, 390, 768 and
1440.

The brief for this phase: one auth shell for the three sign-in pages, the
account dashboard on `PageShell` + `PageMasthead` + `SectionHeader`, a section
rail that is a segmented list on a phone, order rows in the `CommerceLine`
language, shared form primitives and one error pattern, and tokens only.

---

## 1. The five routes, and what they render

| Route | Frame | Opening | Sections | States |
|---|---|---|---|---|
| `/account/[[...accountPath]]` | `PageShell` | `PageMasthead` | `SectionHeader` per panel | `EmptyState` (orders, wishlist, addresses), reading state, unverified panel |
| `/account/login` | `AuthShell` | card `h1` | — | empty / error / success `Notice` |
| `/account/register` | `AuthShell` | card `h1` | — | error `Notice`, in-place success panel |
| `/admin/login` | `AuthShell` (`main`) | card `h1` | — | error `Notice`, demo slot (flag-gated) |
| `/vendor/login` | `AuthShell` (`main`) | card `h1` | — | error `Notice`, demo slot (flag-gated) |

The signed-out `/account` state renders the same `AuthShell` in place, because
the route has always served sign-in, registration and reset without a redirect
(`/account`, `/account/register`, `/account/reset`). That is the fourth door
the shell serves; it is not a fourth frame.

### The account sections

| Section | Path | Panel |
|---|---|---|
| Overview | `/account` | recent orders (max 4), "Your details" definition list, verification panel when unverified |
| Orders | `/account/orders` | every order as a `CommerceLine` row |
| Wishlist | `/account/saved` | saved pieces as taxonomy rows, plus "This device's tray" |
| Addresses | `/account/addresses` | one panel per saved address and the add/edit form |
| Profile | `/account/settings` | profile form, password form, account facts and sign-out |

The rail is a five-segment control on a phone (it scrolls, and the current
segment is brought into view on mount and on section change) and a quiet
vertical rail from 1024. The current section is the ink ground and
`aria-current="page"`, so it is marked by shape and weight as well as colour.

---

## 2. The AuthShell

`apps/web/src/components/auth/AuthShell.tsx` is the only sign-in frame.
`components/account/AuthShell.tsx` and `components/auth/AuthAside.tsx` are
deleted. The full contract, token table and per-page copy are in
[`AUTH_SHELL.md`](./AUTH_SHELL.md).

```
50 / 50 above 900 px                one column at and below 900 px
┌──────────────┬──────────────┐     ┌──────────────────────────┐
│ photograph   │  paper       │     │ photograph (>= 17rem)    │
│ wordmark     │  ┌────────┐  │     ├──────────────────────────┤
│ editorial    │  │ 28 px  │  │     │  ┌────────────────────┐  │
│ line         │  │ plate  │  │     │  │ 28 px plate        │  │
│ caption      │  │ form   │  │     │  │ form               │  │
└──────────────┴──────────────┘     └──────────────────────────┘
```

Measured: the halves are equal within 2 px at 1440, and the plate sits
directly above the form with a **0 px** gap at 320, 390 and 768. The plate is
never hidden.

Only the surface label, eyebrow, title, description, footer, demo slot and
back link differ per page. The demo affordance keeps its flag behaviour: the
server renders it only when `DEMO_LOGIN_ENABLED === 'true'`, and when the flag
is off the demo route 404s and no surface renders the control. Its placement
is the shell's, not the page's, so it cannot drift.

---

## 3. The account atelier, as built

### The order row

```
li.mp-line.mp-line--linked.mp-line--ledger      20 px tray, gold hairline
  a.mp-line__row                                one anchor: one tab stop
    span.mp-line__media                         64 px composed plate (no record photograph)
    div.mp-line__body
      p.mp-line__kind                           "ORDER", gold 11/700/0.12em
      h3.mp-line__name                          the order number, Montserrat 600
      p.mp-line__facts                          placed date · pieces · status
    p.mp-line__amount                           tabular 700, right aligned
```

- **The cart line, in ledger form.** Same tray, media, kind label, name,
  facts, tabular amount and hairline. `CommerceLine` gained one optional
  `href`: with it the whole row is one anchor (as the record card is one
  anchor); without it the cart row keeps its remove control and its current
  behaviour.
- **Currency once.** Where every order shares a currency, the list prints
  "Amounts in USD." above the rows; each amount also carries the currency in a
  visually hidden span, so the number is never ambiguous out loud.
- **Measured row height:** 88 px at 768 and 1440, 105 px at 390, 187 px at 320
  when the facts wrap. The whole tray is the target.

### Panels, primitives and states

- Every form field is the shared `Label` + `Input` pair wired by `htmlFor`/`id`;
  every submit and secondary action is the shared `Button`; every checkbox
  sits on a 44 px `mp-check` row.
- Every panel is `.mp-panel` on the shared plate-soft ground; its heading is
  the shared `SectionHeader`, or the same h3 the summary and state surfaces use
  where a panel sits under a section header.
- Empty orders, empty wishlist and empty address book each render the shared
  `EmptyState` with one real action. The wishlist and address reads say what
  they are reading while the request is in flight.
- A failed action renders the shared `Notice` (below) at the top of the body;
  the page never renders a bare spinner or a stack trace.
- The unverified-email panel is a `.mp-panel` with the resend action; the
  development token is printed only when the API returns one.

### Forms and the one error pattern

`components/system/Notice.tsx` is the shared inline result block (`.mi-notice`,
styled in `styles/maihan-system.css` because the console doors do not load the
page theme). A failure is text first and announced with `role="alert"`; a
confirmation uses `role="status"`. It is not the page-level `ErrorState`, which
replaces a surface that could not load. All five routes use it; the funnel's
existing `.mp-notice` is untouched.

---

## 4. Theme conformance

| Route | `PageShell` | `PageMasthead` | `SectionHeader` | `AuthShell` | Shared states | Primitives |
|---|---|---|---|---|---|---|
| `/account` (signed in) | ✓ | ✓ | ✓ | — | `EmptyState` | `Button`, `Input`, `Label`, `Notice`, `CommerceLine` |
| `/account` (signed out) | — | — | — | ✓ | `Notice` | `Button`, `Input`, `Label` |
| `/account/login` | — | — | — | ✓ | `Notice` | `Button`, `Input`, `Label` |
| `/account/register` | — | — | — | ✓ | `Notice` | `Button`, `Input`, `Label` |
| `/admin/login` | — | — | — | ✓ (`main`) | `Notice` | `Button`, `Input`, `Label` |
| `/vendor/login` | — | — | — | ✓ (`main`) | `Notice` | `Button`, `Input`, `Label` |

The account page's shells live inside the island because the masthead greeting,
the counts and the panels all come from the session it reads. The island is the
one that already existed; no second client boundary was added.

---

## 5. Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | **0 errors** |
| Build, `DATABASE_URL` empty | **exit 0** |
| Tests (`vitest run`) | **618 passed / 21 skipped** (62 files passed, 2 skipped) |
| `node scripts/check-slop.mjs` | **clean** |
| `node apps/web/scripts/v19-token-scan.mjs` | **clean** (0 raw colour, radius, shadow, duration or font size outside a token declaration) |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** across 16 states × 4 widths = **64 page loads** |
| Horizontal overflow | **0 px** at 320/390/768/1440 |
| Clipped layout containers | **0** |
| `<h1>` per state | **1** in every state |
| `<main>` per document | **1** in every state |
| Auth split | equal halves at 1440 within 2 px; plate above form at 320/390/768; **0 gap**, 0 failures |
| Current account section | exactly **1** `aria-current="page"` per account state; **0** clipped in the phone rail |
| Targets under 24 px | **0** (60 controls between 24 and 44 px: breadcrumb links at 32, inline cross-links at 24) |
| Broken images | **0** |
| Console errors | **8**, all deliberate: the signed-out `me` probe (401, 4 widths) and the `login-error` fixture (401, 4 widths). No unexpected error on any state |
| axe "incomplete" | 1,894 nodes, dominated by colour-contrast checks over CSS gradients (the plate hairline, the photographic plate), which axe cannot resolve. The token pairs were checked with the WCAG formula: ink 17.11:1, muted 4.68:1, gold ink 5.09:1 on `#fffdf8`; white on the gold CTA 4.57–5.09:1; muted 4.37:1 on the gold wash is why the development notice uses ink there |
| Internal links | **37 destinations, 0 failing**, including the empty state's `#address-form` anchor and the skip link's `#main-content` on every route; 2 are tagged catalogue-dependent |

The 16 states: account (populated), account (empty), account (unverified),
orders, orders-empty, wishlist, wishlist-empty, addresses, addresses-empty,
profile, signed-out, login, login-error, register, admin login, vendor login.

The flag-on run (`audit-demo-on.json`) measured the two console doors with the
demo control mounted: 8 loads, **axe 0**, overflow 0, clipped containers 0,
console errors 0.

Known conditions, stated rather than hidden:

- **The navbar is untouched, and one scrolled state is flagged by axe.** The
  currency pill in the storefront navbar renders gold on a translucent white
  pill; when the page is scrolled so that pill sits over the light paper, axe
  reports a colour-contrast violation at 320. The audit measures at the page's
  rest position, as the door opens, and the condition is recorded here rather
  than fixed in a surface this phase does not own.
- **Catalogue destinations are tagged.** A saved gemstone links to
  `/products/<slug>` and a saved setting to `/settings/<sku>`. The link check
  tags both and measured them **200** in this build; an environment whose
  catalogue adapter returns nothing answers them 404 by design (`notFound()`),
  which is a property of the environment, not of the link.
- **The category route is still over its JS budget** (pre-existing, unrelated
  to this phase).

---

## 6. Initial JS, before and after

Same method as `check-bundle-budgets.mjs` and v18: the build manifest's
`rootMainFiles` plus the route's client-reference chunks, gzipped from the
exact bytes. "Before" is the `HEAD` build measured with the same script before
the first edit; both files are in this folder (`initial-js-before.json`,
`initial-js-after.json`).

| Route | Before | After | Delta |
|---|---:|---:|---:|
| `/account` | 181.8 KB | 183.5 KB | **+1.7** |
| `/account/login` | 183.3 KB | 185.1 KB | **+1.8** |
| `/account/register` | 183.7 KB | 185.5 KB | **+1.8** |
| `/admin/login` | 176.2 KB | 176.6 KB | **+0.4** |
| `/vendor/login` | 176.4 KB | 176.7 KB | **+0.3** |
| **Five-route total** | **901.4 KB** | **907.4 KB** | **+6.0** |

What that delta is, and what it is not:

- **No new client boundary.** `'use client'` was added to no module. The
  account island, `CustomerAccountApp`, is the same one the route shipped.
- **Two client modules and nine icons left the account route.** `ClientSurface`,
  `ClientThemeToggle` and every lucide import (`ArrowUpRight`, `Gem`, `Heart`,
  `LogOut`, `MapPin`, `Package`, `Settings`, `ShieldCheck`, `UserRound`) are
  gone.
- **The additions are the brief's shared presentational set:** `PageShell`,
  `PageMasthead`, `SectionHeader`, `EmptyState`, `Button`, `Input`, `Label`,
  `Notice`, `AuthShell`, `CommerceLine`. The cart route already ships most of
  them; the account route now pays for their inclusion in its own chunk. The
  chunk count moved 14 → 16, so part of the delta is webpack repartition
  rather than new source (v17 and v18 recorded the same effect).
- **One small effect was added** inside the existing island: the phone rail
  scrolls its current segment into view. It ships no module and no dependency.
- The console doors (+0.4 KB) pay only for the form primitives they now share
  with the rest of the system; their old frames were already in their chunks.

No dependency was added.

---

## 7. Deliberate deviations and what was left alone

1. **The signed-out `/account` door is the one AuthShell, in place.** The route
   has always served sign-in, registration and reset without redirecting
   (`/account`, `/account/register`, `/account/reset`); replacing that with a
   redirect to `/account/login` would have changed the behaviour the brief
   asked to keep. It keeps all three modes and every endpoint.
2. **The portal theme wrapper and its light/dark toggle are gone from
   `/account`.** The page theme is one light theme; the toggle only themed
   `.portal-*` classes that no longer exist on the route, so keeping it would
   have shipped a control that does nothing. This is the same decision v18 took
   for the funnel. The two old sign-out/verify helper components
   (`AccountSignOutButton`, `AccountVerifyEmailPanel`) are not routed; they were
   moved onto the primitives so they cannot drift and still typecheck.
3. **The customer doors stay inside the storefront header and footer; the
   consoles do not.** The navbar is untouched. The shell takes `main` so the
   document never carries two `<main>` landmarks: the consoles render their own,
   the customer doors use the storefront template's.
4. **`(storefront)/loading.tsx` is still the portal-card fallback.** It is the
   route group's generic fallback, not one of the five routes; the account
   route has no `loading.tsx` of its own, and its data surfaces render their
   own reading states.
5. **The signed-out account door keeps its legacy reset-request sub-form** and
   a `Forgot password?` link to `/account/reset`; `/account/login` keeps its
   "Forgot your password?" disclosure. Both behaviours are preserved; only
   their presentation changed.
6. **The order row's composed plate is shown when there is no photograph.**
   Orders carry no record image, so the row uses the same composed plate the
   card and cart line use rather than borrowing a stock stone.
7. **The `login-error` state is an added gate state, not a shipped route.** It
   proves the `Notice` pattern and the server's own message; it is captured and
   audited alongside the five routes.
8. **The legacy `.auth-shell` / `.console-auth` rules remain in
   `lib/storefront-v2-styles.ts` and the vault sheets.** No route renders those
   classes after this phase; they are duplicated legacy declarations, not live
   surfaces, and removing them from `lib/` is a separate cleanup outside this
   phase's five routes.
9. **No source data is invented.** Every count, status, amount and date in the
   screenshots comes from the audit's obviously synthetic fixtures
   (`client@example.invalid`, `MH-TEST-0001`); the account fetches are the same
   endpoints the route shipped.

---

## 8. Screenshots

At 390 and 1440, full page, the demo notice pinned to the end of the document:

- `account-*` (populated), `account-empty-*`, `account-unverified-*`
- `account-orders-*`, `account-orders-empty-*`
- `account-wishlist-*`, `account-wishlist-empty-*`
- `account-addresses-*`, `account-addresses-empty-*`
- `account-profile-*`, `account-signed-out-*`
- `login-*`, `login-error-*`, `register-*`
- `admin-login-*`, `vendor-login-*` (flag off)
- `admin-login-demo-on-*`, `vendor-login-demo-on-*` (flag on)

`audit.json` holds every per-state × width measurement: axe violations and
incompletes, overflow, clipped containers, shell counts, the auth split, the
order-row box, the nav's current marker and clipping, targets, and the console
log. `audit-demo-on.json` holds the flag-on run.

The mobile collapse is `login-390.png` (and every other `*-390.png` auth
shot): the photographic plate sits above the form, never display:none.

---

## 9. Reproduce

```bash
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build            # DATABASE_URL unset
FRESH_API_URL=http://127.0.0.1:3210 pnpm exec next start -p 3219
#                                              # DATABASE_URL unset

BASE_URL=http://localhost:3219 BROWSER_CHANNEL=chrome \
  node apps/web/scripts/v19-page-audit.mjs
BASE_URL=http://localhost:3219 BROWSER_CHANNEL=chrome \
  node apps/web/scripts/v19-link-check.mjs
node apps/web/scripts/v19-initial-js.mjs
node apps/web/scripts/v19-token-scan.mjs
node scripts/check-slop.mjs
pnpm --filter @maihan/web run test
```

The demo-flag-on evidence needs the flag at server start, because it is a
server contract:

```bash
DEMO_LOGIN_ENABLED=true pnpm exec next start -p 3219   # DATABASE_URL unset
BASE_URL=http://localhost:3219 BROWSER_CHANNEL=chrome \
  ONLY=admin-login,vendor-login SHOT_SUFFIX=demo-on \
  node apps/web/scripts/v19-page-audit.mjs
```

`BROWSER_CHANNEL=chrome` (or `msedge`) runs the audit on an installed channel
when Playwright's bundled Chromium is not present. The numbers above were
measured on Chrome 158.
