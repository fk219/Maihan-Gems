# v23 console: the CMS submit chain, vendor orders and statement

Two things this phase had to prove rather than describe: the CMS
`PENDING → IN_REVIEW → APPROVED → PUBLISHED` chain is reachable through the
route table again, and the vendor's two settlement surfaces exist inside the
partner chrome with the data the API actually returns.

The defect was in `api/`, so the fix is in `api/`: the submit route names a page
and the handler now resolves that page's head revision instead of reading a
`revisionId` the path never carried. No route was added, no authorisation gate
changed, no business rule moved.

Measured on the production build (`next start`, `DATABASE_URL` unset) at 320,
390, 768 and 1440.

---

## 1. The submit defect and the fix

**Route, unchanged:** `POST /api/v1/admin/cms/pages/{pageId}/submit`.

| Before | After |
|---|---|
| `adminSubmitForReviewHandler` read `ctx.params['revisionId']`, which the path template never fills. `repo.submitForReview({ revisionId: '' })` threw `MISSING_REVISION` on every call. | The handler reads `pageId`, loads the page and its revision ledger, and submits the **head revision** only when the repository will accept the transition. |

`apps/web/src/api/admin/cms-handlers.ts`:

1. `pageId` from the path; empty → 400 `VALIDATION_FAILED`.
2. `repo.getPage(pageId)`; missing → 404 `NOT_FOUND`.
3. `repo.listRevisions(pageId)` (ordered by version DESC), head = first row.
4. Head is `PENDING` or `REJECTED` → `submitForReview({ revisionId: head.id })` →
   200 with the revision in `IN_REVIEW`.
5. Head is `IN_REVIEW` → 409 `ALREADY_IN_REVIEW`.
6. Head is `APPROVED` → 409 `NOTHING_TO_SUBMIT`, "…already approved; publish the
   page instead".
7. No revisions, or a head with no review state → 409 `NOTHING_TO_SUBMIT`.

`REJECTED` is accepted because `CmsRepository.submitForReview` accepts it; without
that, a rejected revision could never re-enter review, and this console has no
block editor that would create a replacement revision.

**Why not move the revision id into the route.** The console and the publication
read both treat "the page's newest version" as the head
(`publishApproved` orders `r.version DESC LIMIT 1`). A second lookup key would let
a client submit a revision that is not the head, and the publish step would then
ignore it. The page is the right key for both ends of the chain.

### Tests

`apps/web/src/api/admin/cms-submit.spec.ts` — 6 cases through the real handler
and the real repository against a canned executor:

| Case | Result | Writes |
|---|---|---|
| Head is PENDING | 200, `review_state: 'IN_REVIEW'` | select + update + audit |
| Head is REJECTED (resubmission) | 200, `IN_REVIEW` | select + update + audit |
| Head is APPROVED | 409 `NOTHING_TO_SUBMIT`, message names publish | none (2 reads) |
| Head is IN_REVIEW | 409 `ALREADY_IN_REVIEW` | none (2 reads) |
| Page has no revisions | 409 `NOTHING_TO_SUBMIT` | none (2 reads) |
| Page does not exist | 404 `NOT_FOUND` | none (1 read) |

The refused cases assert the call count, so "no write" is measured, not implied.

### The screen

`screens/CmsScreen.tsx` no longer says submit is unavailable. The detail view now
has:

- a **Next step** fact that states what the page needs (a revision, a submission,
  a decision, or publication);
- a `Submit revision N for review` control when the head is `PENDING`/`REJECTED`
  and the role has `content:write`;
- an information notice when the head is `IN_REVIEW`, pointing at the decision
  controls in the ledger row.

Every other control keeps its existing precondition: approve/reject only on
`IN_REVIEW`, publish only on an approved head, archive only on `PUBLISHED`. The
two-person rule is untouched — a trust-bearing page is still approved and
published by someone other than its editor.

**Now reachable end to end:** create draft → (a revision made by an editor) →
submit → decide → publish. The only step with no UI is the block editor that
creates a revision (`POST /pages/{pageId}/blocks`, which works); this phase did
not add one.

---

## 2. The vendor console, inside the existing chrome

No second shell. Both screens render `.portal-section` with the existing
`ConsoleSectionHead`, `.portal-table`, `.portal-stat`, `EmptyState`,
`ConsoleSectionSkeleton` and `.portal-notice`. The rail is the same navy capsule;
the new destinations join the same data-driven model.

| Screen | File | Rail group |
|---|---|---|
| Orders | `components/mgh/operator/screens/VendorOrdersScreen.tsx` | Settlement |
| Statement | `components/mgh/operator/screens/VendorStatementScreen.tsx` | Settlement |
| Nav model | `components/mgh/operator/vendor-nav.ts` | — |
| Formatting | `components/mgh/operator/vendor-format.ts` | — |

`vendor-nav.ts` is read by `VendorPortalApp` and by `ConsoleStateSheet`, exactly
as `admin-nav.ts` is read by the admin console and the sheet. A destination
cannot appear in one and be missing from the other. The palette (`⌘K`) and the
crumb read the same list, so Orders and Statement are reachable from both.

### Orders

**Endpoint:** `GET /api/v1/vendor/orders?limit=&offset=` (existing, tested in
`src/api/vendor.spec.ts`). The vendor is resolved from the session by
`requireVendor`; the screen sends no vendor id, and a member of another vendor
cannot widen the query.

| Column | Source | Note |
|---|---|---|
| Order | `order_number` | allocation id shown beneath as `Allocation xxxxxxxx` |
| Date | `placed_at`, else `order_created_at` | the dim word says which one it is |
| Items | — | **Not recorded**: an allocation carries no line items |
| Subtotal | `subtotal` | `Intl.NumberFormat`, two fraction digits, tabular |
| Commission | `commission` | signed as recorded |
| Payable | `vendor_payable` | the row's decisive figure, emphasised |
| State | `allocation_state` + `order_state` | chip + "Order …" so neither is colour-only |

50 rows per page, `meta.total` from the server, Previous/Next disabled at the
edges. Loading is the section skeleton; empty and error are `EmptyState` with the
cause and the next action.

### Statement

**Endpoint:** `GET /api/v1/vendor/statement` (existing, tested). Sent with no
range, so the window is the vendor's whole ledger, oldest first.

| Column | Source |
|---|---|
| Date | `created_at` |
| Entry | `entry_type` → Sale / Commission / Refund / Payout / Adjustment chip |
| Amount | `amount`, signed, two fraction digits, tabular |
| Balance | `running_balance`, cumulative across every earlier entry |
| Reference | `reference`, else the short order id |

Summary block, with the arithmetic printed on each card:

| Card | Value | Note |
|---|---|---|
| Total earned | Σ `SALE` | "Sum of N sale entries" |
| Total paid | Σ `PAYOUT`, shown as a debit | "No payout recorded" when the ledger holds none |
| Balance | the last `running_balance` | "Closing balance across the whole ledger" |
| Net movement | `meta.total` | every entry type, as the API reported it |

A card with no matching entry prints an em dash, never a zero that could read as
a payout. A ledger holding more than one currency shows a notice and no combined
totals. The screen never initiates, schedules or estimates a payout: payouts are
arranged by the house, and the only payout figure shown is one already written to
the ledger.

---

## 3. Endpoints: what was used, what is missing

| Need | Endpoint | State |
|---|---|---|
| Vendor allocations | `GET /api/v1/vendor/orders` | exists, tested, used |
| Vendor ledger | `GET /api/v1/vendor/statement` | exists, tested, used |
| Allocation line items / item count | — | **missing**; an allocation has no line items, so the column prints "Not recorded" |
| Per-allocation detail | — | **missing**; no `GET /api/v1/vendor/orders/{id}`, so there is no drill-down |
| Order detail | `GET /api/v1/orders/{orderId}` | exists, but it is the **customer** boundary and a vendor has no grant on it |
| Vendor payout | — | **missing by design**; no tool or route initiates a payout |
| `/api/fresh/vendors/{code}/orders`, `/statement` | — | **missing**; the fresh family has inventory, analytics and submissions only |

The compatibility layer was not extended. Adding a second route family for data
the v1 vendor surface already serves would duplicate the gate and the shape for
no caller. The screens therefore call the tested `/api/v1/vendor/**` endpoints,
the same way the admin console calls `/api/v1/admin/**`.

---

## 4. One client, one stylesheet

- `admin-api.ts` now exports `consoleApi` as the same function and reads a money
  `total` as `meta.totalText` (the statement's total is a decimal string, not a
  count). One transport; no vendor copy.
- The vendor route and the vendor state sheet now load `console-v22.css`. The
  vendor console has always rendered the shared `EmptyState`, whose `.mp-state`
  recipe lives in that layer; without it the partner empty states were unstyled
  text. The layer adds no chrome.

---

## 5. Measured gates

| Gate | Result |
|---|---|
| `pnpm --filter @maihan/web run typecheck` | **0** (exit 0) |
| `pnpm --filter @maihan/web run build`, `DATABASE_URL` unset | **0** (exit 0); `/console-preview` and `/console-preview/vendor` stay static (`○`) |
| `pnpm --filter @maihan/web run test` | **645 passed / 21 skipped** (635 baseline + 10: 6 submit, 3 nav, 1 transport) |
| `node scripts/check-slop.mjs` | **clean** (exit 0) |
| `node apps/web/scripts/v21-token-scan.mjs` (scope extended to the new files) | **clean**, 0 hits |
| axe WCAG 2.0/2.1/2.2 A+AA, 2 sheets × 4 widths | **0 nodes** (8/8 clean) |
| Horizontal overflow, same 8 | **0 px** (document and body) |
| Console errors, same 8 | **0** |
| Gated redirects | `/admin` → `/admin/login`, `/vendor` → `/vendor/login` |
| Chrome drift | sidebar 22 px, nav row 44 px, header 56/64 px, table head 8.5 px, KPI 26 px, field 44 px — unchanged on both sheets |
| EmptyState mapping | 20 px radius, 1 px border, `display: grid` on both sheets |
| New sections rendered | admin: Conflicts, Derived identities, Pages (with the submit control), Certificate review, Migration; vendor: Orders, Statement |

`audit.json` holds the eight rows and the two redirect rows.

The three endpoints this phase touches were also probed against the built
server: `GET /api/v1/vendor/orders`, `GET /api/v1/vendor/statement` and
`POST /api/v1/admin/cms/pages/{pageId}/submit` each answer **401** before the
database seam, which proves the route is mounted and the gate runs before any
read.

---

## 6. Screenshots

| File | What it is |
|---|---|
| `console-admin-390.png` | `/console-preview` full page at 390, Pages section with the submit control |
| `console-admin-1440.png` | The same at 1440 |
| `console-vendor-390.png` | `/console-preview/vendor` full page at 390, Orders and Statement sections |
| `console-vendor-1440.png` | The same at 1440 |
| `audit.json` | axe, overflow, offenders, nav labels, section titles, controls, chrome and EmptyState per state/width |

The mounted screens remain **session-gated**: `/admin/**` needs a live session
whose user carries an administrative role, `/vendor/**` a live session and a
vendor membership, and this build has `DATABASE_URL` unset. They could not be
screenshotted or axe-audited in their live state, and no blank capture was
substituted. What is measured is the static sheet that renders the same classes,
tables, chips, forms, `EmptyState` and skeleton, plus the door redirect itself.

Not measured on any state: a real session, live ledger or allocation rows, the
dark theme inside the console shell, and the refusal paths that need a live
database (MISSING_REVISION, INVALID_TRANSITION, two-person refusals).

---

## 7. Re-run

```
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build          # DATABASE_URL unset
pnpm --filter @maihan/web run test
node scripts/check-slop.mjs
node apps/web/scripts/v21-token-scan.mjs
# next start -p 3231, then
BROWSER_CHANNEL=chrome node apps/web/scripts/v23-console-audit.mjs
```
