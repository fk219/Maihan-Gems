# v18 commerce funnel: one plate, one stepper, one receipt

Phase 3 of the page theme. The cart, the three checkout stages and the order
confirmation now sit on the same shell, the same type scale and the same money
presentation as every other converted route. Measured on the production build
(`next start`, `DATABASE_URL` empty) at 320, 390, 768 and 1440.

The brief for this phase: the funnel on `PageShell` + `PageMasthead` +
`SectionHeader` + the shared states; cart lines in the record card's language but
as rows; one stepper shared by every stage; a calm receipt; the currency named
once per column; and no number the ledger did not give us.

---

## 1. The five routes, and the shells they use

| Route | `PageShell` | `PageMasthead` | `SectionHeader` | Row form | Summary | Shared states |
|---|---|---|---|---|---|---|
| `/cart` | ✓ (page) | ✓ | ✓ ×1 | `CommerceLine` ×n | `SummaryPanel`, sticky ≥1024 | `EmptyState` (empty tray), `ErrorState` (failed read), `OrderSkeleton` (route loading), `OrderRowsPending` (island load) |
| `/checkout/order-summary` | ✓ (group layout) | ✓ | ✓ ×2 | `CommerceLine` ×n | ✓ sticky | `EmptyState` (nothing to check out), `FunnelSkeleton` (dynamic fallback) |
| `/checkout/payment-order` | ✓ (group layout) | ✓ | ✓ ×1 | — | ✓ sticky | same as above |
| `/checkout/secure-payment` | ✓ (group layout) | ✓ | ✓ ×1 | — | ✓ sticky | same as above |
| `/checkout/confirmation/[orderId]` | ✓ (group layout) | ✓ | ✓ ×4 | receipt rows | ✓ sticky | `ErrorState` (`error.tsx`), `FunnelSkeleton` (`loading.tsx`) |

`checkout/layout.tsx` owns the plate for the whole group, so a stage page renders
a masthead and its sections and never a second frame. The audit counts exactly
one `.mp-page`, `.mp-shell`, `.mp-plate` and `.mp-masthead` in every one of the
ten measured states.

The stepper's document box (measured inside the plate, so the untouched navbar's
own height does not enter the number) is **identical on all three stages at
every width**:

| Width | top | left | width | height |
|---:|---:|---:|---:|---:|
| 320 | 372 | 36 | 248 | 66 |
| 390 | 346 | 36 | 318 | 66 |
| 768 | 299 | 56 | 656 | 50 |
| 1440 | 367 | 168 | 1104 | 50 |

---

## 2. The cart line, as built

```
li.mp-line                         20 px tray, plate-soft, gold hairline
  span.mp-line__media              64 px, 16 px radius, the record's own photograph
    img | span.mp-card__plate      or the composed facet plate (no borrowed image)
  div.mp-line__body
    p.mp-line__kind                gold 11/700/0.12em (Loose stone, Matched pair, …)
    h3.mp-line__name               Montserrat 600, 15.5 → 16 px
    p.mp-line__facts               Manrope 14, tabular, muted (Ref …)
  p.mp-line__qty                   "Quantity 1"; the visible "Qty" label is on a phone
  p.mp-line__amount                tabular 700, right aligned, the number only
  button.mp-line__remove           44 × 44, Trash glyph, spoken "Remove <name>"
```

- **Same language as `RecordCard`, in row form.** Same 20 px tray, same 16 px
  media radius, same gold kind label, same Montserrat name, same tabular price,
  same hairline. The card's one-anchor rule becomes the row's one-destination
  rule: the row is not a link, so nothing inside it is a tab stop except the
  remove control.
- **A phone reflows the row, it does not shrink it.** Two rows: photograph and
  identity on the first, quantity and amount on the second, remove pinned to the
  top right. The desktop grid is `64 / 1fr / 56 / 128 / 44`.
- **One summary panel.** 20 px radius, `--mp-plate` ground, the same masked gold
  hairline as the plate and the card, the card shadow, sticky at ≥1024 with a
  96 px top offset, inline below.
- **Empty tray:** the shared `EmptyState`, one action, "Browse the vault".
- **Failed read:** the shared `ErrorState` with retry and a browse link. A
  failed tray read is no longer rendered as an empty bag (`useMergedBag` gained
  `failed` and `reload`; the endpoints and merge semantics are unchanged).

---

## 3. The stepper, as built

`components/commerce/CheckoutSteps.tsx` is the only stepper. `CheckoutFlow`
renders it once, above the stage body, and passes its own current stage.

| Property | Spec |
|---|---|
| Element | `ol.mp-progress[aria-label="Checkout progress"]`, three `li.mp-progress__item` |
| Position | first block inside `.mp-funnel`, under the page masthead, above the stage body. Measured identical on all three stages (§1). |
| Labels | `Order summary` · `Secure payment` · `Order confirmation` |
| Current | `data-state="current"` + `aria-current="step"`; 26 px mark, 1 px `--mp-gold-deep` ring, `--mp-gold-wash` ground, `--mp-gold-ink` numeral |
| Completed | `data-state="completed"`; mark inverts to `--mp-ink` ground with a check glyph, rail in `--mp-line-gold`, label `--mp-ink-soft` |
| Upcoming | `data-state="upcoming"`; 1 px `--mp-line` ring, `--mp-muted` numeral and label |
| Not colour-only | The mark changes shape (check vs numeral), the label weight changes, and every item carries a visually hidden state word: `, completed` / `, current step` / `, not started` |
| Geometry | 3 equal columns at every width; mark 26 px, label under the mark; label 12.5 px on a phone, 14 px from 768 |
| Motion | none. State changes are instant; the shared reduced-motion rule already stops every transition. |

The state is driven by the flow's real stage, never by the URL. The three
`/checkout/*` routes are entry aliases of one stateful flow (§9.1), so a stepper
that trusted the URL would claim a stage the flow may not have reached.

---

## 4. The receipt, as built

`/checkout/confirmation/[orderId]` is a calm ledger read from
`GET /api/v1/orders/{order_number}`:

- **Masthead:** breadcrumb, eyebrow "Order ledger", `Order <number>`, placed
  date and correspondence address, a status chip (`pending payment`), and a
  fact row (`2 pieces reserved`, `Payment recorded <date>` when `paid_at` is
  set).
- **Reserved pieces:** one row per order line, with the code snapshot, quantity
  and unit price in the meta line, and the line amount right aligned under an
  `Amount (<currency>)` header.
- **Delivery destination:** the recorded address, or "Not recorded on this
  order." A customer note is printed with its own label.
- **Next steps:** three short cards (reference, settlement, correspondence),
  each stating only what the ledger supports.
- **Ledger events:** the events the API returned, with timestamps.
- **Totals panel:** subtotal, discount (only when non-zero), shipping, tax and
  order total, from the order's own values. No delivery estimate, no promotion,
  no confetti, no celebratory illustration.

On a phone the totals panel follows the pieces it totals; the next steps and the
event trail are page-level sections after it.

---

## 5. Money presentation

| Rule | Implementation |
|---|---|
| Tabular numerals everywhere | `.mp-page` sets `font-variant-numeric: tabular-nums lining-nums`; every money cell repeats it |
| Currency once, in the column header | `.mp-line-head` prints `Amount (USD)`; `SummaryPanel` prints `Amounts in <currency>` in the panel head; the receipt's list head does the same |
| Never per cell | `amountCell()` / `convertedCell()` return a grouped number with two decimals. The audit strips visually hidden nodes and asserts **0** money cells contain a currency code or symbol |
| Still unambiguous to assistive tech | Each amount carries the currency in a visually hidden span, so "3,200.00" is announced as "USD 3,200.00" |
| One conversion | `convertedCell` uses `CURRENCY_CONFIG`'s rate and the same rounding as `formatCurrencyAmount`, so a cell and a formatted price never disagree |

New module: `components/commerce/money.ts`. `Money` (design-system) is untouched
for the surfaces that print a single fully formatted amount.

---

## 6. The honest unconfigured states, preserved

| Surface | State | Rendered |
|---|---|---|
| Cart summary | always | `Subtotal` only. "Shipping, duties and documentation are quoted at checkout. Nothing is added silently." |
| Checkout quote | `quote === null` (not configured / not answered) | `Tax: Calculated at placement` · `Shipping: Calculated at placement` · `Due: Quoted at placement` |
| Checkout payment | no live PSP | "Test instrument. Dev mode captures a test payment without moving real money. Card and escrow rails are not enabled in this build." |
| Checkout selection | server cart not in step with the tray yet | the having lines render, with "Syncing your selection with the vault…" |
| Receipt | ledger values only | a `0.00` shipping or tax line prints `0.00`; no delivery date, no "included" claim |
| Every data surface | empty / failed | `EmptyState` with one real action; `ErrorState` with retry, never a stack trace |

Removed because nothing in the responses the page can read supports them:

| Was | Now |
|---|---|
| "Armoured courier — Included" | removed; shipping is quoted at checkout |
| "Settlement total" (the subtotal, relabelled) | "Subtotal" |
| "14-day sealed return privilege" | removed |
| "Fixed specimen pricing · insured dispatch arranged by the atelier" | removed |
| `Due` printed as the subtotal while tax and shipping were unknown | "Quoted at placement" |
| a stock gemstone photograph on every cart line | the composed plate when the record carries no photograph |
| a failed tray read shown as an empty bag | `ErrorState` |

---

## 7. Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | **0 errors** |
| Build, `DATABASE_URL` empty | **exit 0** |
| Tests (`vitest run`) | **618 passed / 21 skipped** |
| `node scripts/check-slop.mjs` | **clean** |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** — 10 states × 4 widths = **40 page loads** |
| axe "incomplete" | 1,113 nodes, dominated by colour-contrast checks over CSS gradients (the plate hairline, the composed media plate), which axe cannot resolve. The tokens used were checked with the contrast formula: ink 17.11:1, muted 6.32:1 (5.75:1 on plate-soft), gold ink 7.07:1, ink on the error wash 16.23:1, white on the gold CTA 4.57–5.95:1. |
| Horizontal overflow | **0 px** at 320/390/768/1440 |
| Clipped layout containers | **0** |
| `<h1>` per state | **1** (0 states with two) |
| Currency printed in a cell | **0** |
| Interactive targets under 24 px | **0** (WCAG 2.5.8 AA). The only controls under 44 px are the shared breadcrumb links (32 px), the same on every converted route; every funnel control is 44 px. |
| Internal links | **28 destinations, 0 failing** (redirects disabled, hash targets checked) |
| Broken images | **0** |
| Console errors | **22**, all accounted for: 12 are the deliberate `404` from the quote fixture (the unconfigured state); the rest are React's server-error boundary logs on the `confirmation-error` state (the boundary rendering, retry-dependent: 6 on one run, 10 on the next). No unexpected error on any state. |

### Initial JS, before and after

Same method as `check-bundle-budgets.mjs`: `rootMainFiles` plus the route's
client-reference chunks, gzip of the exact bytes. "Before" is the v17 build at
`HEAD` measured with `v18-initial-js.mjs` before the first edit.

| Route | Before | After | Delta |
|---|---:|---:|---:|
| `/cart` | 179.5 KB | 183.1 KB | **+3.6** |
| `/checkout/order-summary` | 183.7 KB | 185.0 KB | **+1.3** |
| `/checkout/payment-order` | 183.7 KB | 185.0 KB | **+1.3** |
| `/checkout/secure-payment` | 183.7 KB | 185.0 KB | **+1.3** |
| `/checkout/confirmation/[orderId]` | 176.9 KB | 177.5 KB | **+0.6** |
| **Five-route total** | **907.5 KB** | **915.6 KB** | **+8.1** |

**No new client island, no new dependency, no new state or effect.** The three
islands that already existed (`CartPageClient`, `CheckoutFlow`) now render the
shared presentational modules the brief requires (`CommerceLine`, `SummaryPanel`,
`SectionHeader`, `EmptyState`, `ErrorState`, `Input`, `Label`, `CheckoutSteps`,
`money`). The cart also drops two lucide glyphs it no longer uses and takes a
pure-markup skeleton (`OrderBones`) instead of importing Skullet into the route
chunk (−0.3 KB against the same change with Skullet in the island). The
remaining delta is those modules; the cart's chunk count moved 16 → 18, so part
of its +3.6 KB is webpack repartition rather than new source (v17 recorded the
same effect on an untouched route).

Pre-existing condition, unchanged by this phase: `check:budgets` still fails the
category route (`/[varietySlug]` 185.3 KB against 170). It was 185.3 KB before
this diff and no file it renders was touched; the fix is the explorer
split/deferred, not presentation.

---

## 8. Deliberate deviations

1. **The three `/checkout/*` routes are entry aliases of one flow.** The flow
   advances in place, exactly as it shipped; making each route own a stage would
   have changed the behaviour the brief asked to keep. The masthead is therefore
   identical on all three and the stepper carries the stage, driven by state and
   never by the URL.
2. **The portal theme wrapper and its dark toggle are gone from the funnel.**
   `ClientSurface` themed `.portal-*` surfaces that no longer exist here; keeping
   the toggle would have shipped a control that does nothing. The storefront's
   paper theme is the funnel's only theme.
3. **The page theme's heading scale is now scoped to win the cascade.**
   `body .golden-cloud-gallery h1/h2` (one class, two elements) outranked
   `.mp-h1`/`.mp-h2` (one class), so every converted route since v16 rendered h2
   at 48 px instead of the declared `clamp(26px, 3.4vw, 38px)`. `.mp-h1`,
   `.mp-h2`, `.mp-summary__title`, `.mp-line__name` and `.mp-step__title` now
   carry their two-class scope (as `.mp-card__name` already did). This is a
   cascade correction, not a redesign: the declared tokens are what render now.
4. **The checkout field set is unchanged.** Postal code, region and phone are
   still filled only by a saved address; adding inputs would have changed what
   the form submits.
5. **`useMergedBag` can report a failed read.** It gained `failed` and `reload`;
   the endpoint, the token, the merge order and the cart-authoritative rule are
   unchanged. A stale or converted cart (404/expired) is still an absence, not a
   failure.
6. **Screenshots of stages 2 and 3, and of the receipt, are harness-driven.**
   This environment has no catalogue database and no payment provider. The audit
   answers the commerce endpoints with fixtures (`MH-TEST-0001`,
   `buyer@example.invalid`, "Test line: …") and runs a fixture order server for
   the receipt's server-side read. No source price, record or order is
   reproduced; the screenshots show test data because they are test data.

---

## 9. Screenshots

At 390 and 1440, full page, the demo notice pinned to the last screen:

`cart-{390,1440}.png` (populated), `cart-empty-*`, `checkout-empty-*`,
`checkout-payment-order-*`, `checkout-secure-payment-*`,
`checkout-selection-*` (stage 1, with the unconfigured quote),
`checkout-step-2-*`, `checkout-step-3-*`, `confirmation-*` (receipt),
`confirmation-error-*`.

The three `checkout-empty` / `checkout-payment-order` / `checkout-secure-payment`
captures are **byte-identical** (same SHA-256): the three routes are entry
aliases of one flow in one state, and the identical files are the proof of it.

`audit.json` holds every per-state × width measurement: axe violations and
incompletes, overflow, clipped containers, the shell counts, the stepper states
and boxes, the money cells and currency labels, the unconfigured-value list, the
console log.

---

## 10. Reproduce

```bash
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build            # DATABASE_URL unset
FRESH_API_URL=http://127.0.0.1:3210 pnpm exec next start -p 3218
#                                              # DATABASE_URL unset

BASE_URL=http://localhost:3218 node apps/web/scripts/v18-page-audit.mjs
BASE_URL=http://localhost:3218 node apps/web/scripts/v18-link-check.mjs
node apps/web/scripts/v18-initial-js.mjs
node scripts/check-slop.mjs
pnpm --filter @maihan/web run test
pnpm --filter @maihan/web run check:budgets
```

`BROWSER_CHANNEL=chrome` (or `msedge`) runs the audits on an installed channel
when Playwright's bundled Chromium is not present. The numbers above were
measured on the installed Chrome channel.

The runner notes one pre-existing condition it does not own: `/api/fresh/auth/addresses`
answers `401` for a signed-out visitor, so an unauthenticated checkout logs one
failed request before the flow renders its (correct) empty address list. The
audit answers that probe with an empty list so the page is what gets measured.
