# AuthShell — the one sign-in frame

`apps/web/src/components/auth/AuthShell.tsx` is the only sign-in frame in the
build. `/account/login`, `/account/register`, `/admin/login` and `/vendor/login`
render it, and `/account`'s signed-out state renders it too, so a visitor never
meets a fourth interpretation of "sign in".

It replaces two earlier frames: the paper-only `.auth-shell` used by the
customer doors and the `.mh-auth` markup each console page composed by hand.
`components/account/AuthShell.tsx` and `components/auth/AuthAside.tsx` are
deleted.

---

## 1. The composition

```
.mh-auth                                  the 50/50 grid, 100svh
  aside.mh-auth__aside                    the photographic plate
    .mh-auth__media > img                 the lit still (decorative, alt="")
    .mh-auth__veil                        the ink scrim
    .mh-auth__light                       the one key light
    p.mh-auth__brand                      "Maihan Gems"
    .mh-auth__aside-body
      p.mh-auth__quote                    one editorial line
      p.mh-auth__caption                  "<surface> · 608 Fifth Avenue, New York"

  section.mh-auth__panel[aria-labelledby] the paper half
    .mh-auth__card                        the 28 px plate
      p.mh-auth__eyebrow                  the surface label
      h1#auth-title                       the page's only h1
      p.mh-auth__note                     one paragraph of copy
      {children}                          the form (a client island)
      p.mh-auth__divider + {demo}         only when the server flag is on
      .mh-auth__footer                    the cross-link (login <-> register)
      a.mh-auth__back                     the way out (consoles only)
```

Above **900 px** the grid is `minmax(0,1fr) minmax(0,1fr)`: two equal halves,
measured. At **900 px and below** it is one column and the plate stays, above
the form, at `clamp(17rem, 40vh, 24rem)` (16 rem at the narrowest). The house is
the first thing a phone meets; it is never display:none.

## 2. The contract

| Prop | Required | Role |
|---|---|---|
| `surface` | yes | Names the plate (`aria-label`) and the caption ("Client access", "Atelier console", "Vendor portal"). |
| `eyebrow` | yes | The card's only eyebrow. |
| `title` | yes | The page's `h1`. |
| `description` | yes | One paragraph under the title. |
| `children` | yes | The form island. |
| `line` | no | The plate's editorial line. Shared default: "The stone comes first. / The record follows." |
| `caption` | no | Overrides the caption; the default is the surface and the house. |
| `footer` | no | The cross-link under the form. |
| `demo` | no | The demo affordance. The shell owns its placement (after the form, behind an "or" divider). The page passes it only when `DEMO_LOGIN_ENABLED === 'true'`. |
| `back` | no | `{ href, label }`, the console doors' way back to the storefront. |
| `main` | no | `true` on a route that is not already inside the storefront template's `<main>`. Renders `<main id="main-content">`; otherwise a `<div>`. |

Only these differ per page: `surface`, `eyebrow`, `title`, `description`,
`footer`, `demo`, `back`, `main`. The plate, the card, the type scale, the
spacing and the demo placement are the shell's.

## 3. Per-page copy

| Route | `surface` | eyebrow | `title` | `main` |
|---|---|---|---|---|
| `/account/login` | Client access | Client access | Welcome back | no (template's `<main>`) |
| `/account/register` | Client access | Client access | Create your account | no |
| `/admin/login` | Atelier console | Administration | Atelier console | yes |
| `/vendor/login` | Vendor portal | Partners | The vendor portal | yes |
| `/account` (signed out) | Client access | Client access | Welcome back / Open a client account / Reset your password | no |

## 4. Tokens

The frame declares its own four tokens on `.mh-auth`; every other value reads
the `--mi-*` design-system scale (maihan-system.css). No rule in
`app/console-auth.css` writes a raw colour, radius, shadow, duration or font
size — `apps/web/scripts/v19-token-scan.mjs` measures that.

| Token | Value | Used by |
|---|---|---|
| `--auth-paper` | `#fbf8f2` (the page theme's `--mp-paper`, declared here because the consoles do not load maihan-pages.css) | the right half's ground |
| `--auth-plate` | `#fffdf8` (the page theme's `--mp-plate`) | the card |
| `--auth-obsidian` | `var(--mi-navy-deep)` | the plate's ground under the photograph |
| `--auth-rule` | `var(--mi-line)` | dividers and the card's field rules |
| `--auth-r-plate` | `28px` | the card's radius (the brief's 28 px plate) |
| `--auth-fs-quote` | `clamp(2rem, 3.2vw, 2.75rem)` | the editorial line |
| `--auth-fs-title` | `clamp(1.75rem, 2.8vw, 2.375rem)` | the h1 |
| `--auth-hairline` | gold mask gradient from `--mi-gold-line*` | the card's 1 px edge |
| `--auth-veil` | ink scrim | the photograph's legibility |
| `--auth-light` | `--mi-gold-ring` radial | the one key light |

The paper and the plate are the page theme's own values, so the auth door and
the account dashboard sit on the same ground as every converted route. The
card wears the same masked gold hairline as `.mp-plate`, `.mp-card` and
`.mp-line` in the page theme. Gold appears once on the form: the primary
button (`Button variant="primary"`).

## 5. Forms and messages

Every field is the shared `Label` + `Input` pair (ADR-030), wired by `htmlFor`
and `id`. Every submit is the shared `Button`. Every failure is the shared
`Notice` primitive (`components/system/Notice.tsx`, `.mi-notice`):
text-first, `role="alert"` for a failure and `role="status"` for a
confirmation, so tone is never carried by colour alone. `Notice` is styled in
`styles/maihan-system.css` because the console doors do not load the storefront
page theme; the page theme's own inline error block (`.mp-notice`) is unchanged
for the funnel.

## 6. Behaviour preserved

| Behaviour | Where it lives now |
|---|---|
| Admin session guard and `redirect('/admin')` | `admin/login/page.tsx`, unchanged |
| Vendor session guard and `redirect('/vendor')` | `vendor/login/page.tsx`, unchanged |
| Vendor membership check after sign-in | `VendorLoginForm`, unchanged |
| Demo route 404 when the flag is off | `lib/demo-login.ts` + `DemoLoginButton`, unchanged |
| Demo affordance absent when the flag is off | the page passes `demo` only when `isDemoLoginEnabled()` |
| Demo placement | `AuthShell` renders the divider and slot in the same position on every door |
| Password cleared after every attempt | both forms, unchanged |
| Customer sign-in redirects by role | `AccountLoginForm`, unchanged |
| The in-place `/account` door (no forced redirect) | `CustomerAccountApp`'s signed-out branch, unchanged |
| Storefront header and footer | untouched; both customer doors still render inside them |

## 7. Landmarks and accessibility

- One `<h1>` per page: the card's title. The `<h1>` id is `auth-title`, and the
  form panel is its `aria-labelledby` target.
- One `<main>` per document. The consoles render it; the customer doors use the
  storefront template's landmark. The shell is told which with `main`.
- The plate is `aside` with an accessible name (`"<surface> — Maihan Gems"`);
  the photograph is decorative (`alt=""`) and `aria-hidden`.
- Every control is at least 44 px tall except the cross-links, which are at
  least 24 px (WCAG 2.5.8) and sit inline in a sentence.
- Focus is the global gold ring; inputs also raise their border and a 3 px
  ring, and the submit keeps its shape while disabled.
- `prefers-reduced-motion` is honoured by the shared rules; the frame adds no
  decorative motion of its own.
- Contrast on the paper half (measured with the WCAG formula): ink 17.11:1,
  muted 4.68:1 and gold ink 5.09:1 against the card's `#fffdf8`; muted 4.55:1
  against the paper's `#fbf8f2`; white on the gold CTA 4.57:1 at the gradient's
  brightest stop. The development notice switches to ink on its gold wash
  (17.39:1) because muted there is 4.37:1.

## 8. Rejected alternatives

- **Two shells** (one per product family). The admin and vendor doors already
  shared a plate; the customer doors did not. Keeping two is what produced the
  drift this phase removes.
- **Hiding the plate on a phone.** A form-only phone screen loses the house and
  leaves the page looking like any other login. The plate collapses above the
  form instead.
- **A dark card.** The console frame was paper inside an obsidian ground. The
  card stays paper: it is the instrument, and it holds the only form on the
  page.
