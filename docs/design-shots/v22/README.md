# v22 console: the governance screens

> **Superseded in part.** The CMS submit defect recorded in §5 is fixed in
> v23 (`docs/design-shots/v23/README.md`). Everything else here still describes
> the admin suite as built.

Four operator screens that already had repositories, API routes and (in three
cases) unmounted panels — but no route that mounted them — are now inside the
Phase 6 admin console. No second chrome: the rail, capsule header, frame,
ledger table, KPI, form primitives, `EmptyState`, `ConsoleSkeleton` and
`Notice` are the existing recipes. No fetch, repository, authorisation gate or
business rule in `api/`, `packages/` or `src/lib` was changed.

Measured on the production build (`next start`, `DATABASE_URL` unset) at 320,
390, 768 and 1440.

---

## 1. What was built

| Screen | File | Rail group |
|---|---|---|
| Governance — conflicts + derived identities | `components/mgh/operator/screens/GovernanceScreen.tsx` | Data |
| Migration — import batches | `components/mgh/operator/screens/MigrationScreen.tsx` | Data |
| Pages — CMS lifecycle | `components/mgh/operator/screens/CmsScreen.tsx` | Content |
| Certificate review — queue + dossier | `components/mgh/operator/screens/CertificateReviewScreen.tsx` | Trust |

Supporting modules:

| File | What it is |
|---|---|
| `components/mgh/operator/admin-nav.ts` | The one nav model (destinations, groups, the capability each needs, `filterAdminNav`). The mounted console and the state sheet both read it; the pre-existing entries keep their old visibility. |
| `lib/admin-nav-grants.ts` | Server-only. Asks the domain's `hasCapability` once per role and returns `ConsoleGrants` as plain data. The client bundle never imports the domain barrel (`node:crypto`). |
| `components/mgh/operator/admin-api.ts` | The console's `/api/v1/admin/**` client: `{ data, meta }` unwrap, refusal message verbatim, honest unreachable result. |
| `components/mgh/operator/console-parts.tsx` | `ConsoleSectionHead`, `ConsoleNotice`, `ConsoleSectionSkeleton`, `ConsoleFact`, `ConsoleSourceLink`. |
| `components/mgh/operator/console-labels.ts` | One status vocabulary and chip tone map, including the CMS, certificate, review and batch states. |
| `styles/console-v22.css` | Two-sided compare, fact list, form grid, anomaly list, and the `.mp-state` mapping. Tokens only. |

---

## 2. Screens and the endpoints they call

All endpoints exist in `src/api/routes.ts` and gate through ADR-027 before the
repository. A 401 returns to the console's door; a 403 is rendered as
"Not permitted for your role" in that panel only.

### Governance — conflicts

| Action | Endpoint |
|---|---|
| Read the queue (both sides, resolved filter, batch filter) | `GET /api/v1/admin/conflicts?resolved=&batchId=&limit=&offset=` |
| Resolve once | `POST /api/v1/admin/conflicts/{conflictId}/resolve` |

The list shows a two-line preview of each side; the detail shows both values
verbatim with their source links, "Use side A" / "Use side B" / a typed value,
and an optional note. The form starts empty, a choice is confirmed, the server
refuses a second decision (409), and the resolved detail shows the chosen value,
the timestamp and the actor. The resolved view is read-only.

### Governance — derived identities (INV-08)

| Action | Endpoint |
|---|---|
| Read the queue | `GET /api/v1/admin/derived-identities?reviewState=&limit=&offset=` |
| Approve | `POST /api/v1/admin/derived-identities/{productId}/approve` |
| Reject | `POST /api/v1/admin/derived-identities/{productId}/reject` |

Views: Awaiting (UNREVIEWED + PENDING, fetched together so the KPI totals are
server counts), Approved, Rejected, All. The table shows the derived SKU, the
evidence status (always INFERRED), the review state and the note. The detail
says in words that approval records a review decision only: no source SKU is
created, no attribute is filled, the product stays DRAFT and unpublished. A
rejection requires a reason; both decisions are confirmed and terminal.

### Pages — CMS lifecycle

| Action | Endpoint |
|---|---|
| List by workflow state | `GET /api/v1/admin/cms/pages?state=&limit=&offset=` |
| Read one page + revisions | `GET /api/v1/admin/cms/pages/{pageId}` |
| Create a draft | `POST /api/v1/admin/cms/pages` |
| Decide a revision | `POST /api/v1/admin/cms/revisions/{revisionId}/decide` |
| Publish an approved head | `POST /api/v1/admin/cms/pages/{pageId}/publish` |
| Archive a published page | `POST /api/v1/admin/cms/pages/{pageId}/archive` |
| Submit for review | **broken — see §5** |

Create takes slug, title, a kind from the handler's eight-value enum, and an
optional opening paragraph stored as one `RICH_TEXT` block. The detail shows
the page's facts, its revision ledger (state, note, date) and the actions the
actor's capability allows: approve/reject only on an `IN_REVIEW` revision,
publish only when the head revision is `APPROVED`, archive only when
`PUBLISHED`. A control that the API would refuse is disabled and the reason is
printed; nothing is pre-empted.

### Certificate review

| Action | Endpoint |
|---|---|
| Pending queue (anomalies first, then lowest field) | `GET /api/v1/admin/certificates?limit=&offset=` |
| Dossier (fields, bands, anomalies, `verifiable`) | `GET /api/v1/admin/certificates/{certificateId}` |
| Decide | `POST /api/v1/admin/certificates/{certificateId}/decide` |
| Resolve an anomaly | `POST /api/v1/admin/certificates/anomalies/{anomalyId}/resolve` |

The queue is the repository's own order. The dossier shows every extracted
field with its confidence as a percentage and its band chip, whether it is
material, and whether it may be displayed publicly; the anomaly list shows
severity, type, detail, and a resolution form on open rows. The whole-document
approval shows the domain's `verifiable` flag and prints the API's refusal
message verbatim when the 0.90 threshold or an open ERROR anomaly blocks it.

### Migration

| Action | Endpoint |
|---|---|
| Batches with counts and open conflicts | `GET /api/v1/admin/import-batches?limit=&offset=` |

Read-only. Each row carries staged/accepted/rejected/quarantined counts and
`open · total` conflicts; "Open conflicts" switches to Governance with that
batch's filter applied. The screen never starts, retries or deletes a run.

---

## 3. Rail entries and gating

`ADMIN_NAV` is data-driven. The existing entries are ungated (unchanged
visibility); the four new ones declare the same capability their endpoint gates
on:

| Group | Destination | Requires (any one) |
|---|---|---|
| Content | Pages | `content:list` |
| Data | Governance | `conflicts:list` or `derived_approvals:list` |
| Data | Migration | `import_batches:list` |
| Trust | Certificate review | `certificates:list` |

`AdminGatePage` (server) reads the session role and calls `grantsFor(role)`,
which uses the domain's single capability table. The result crosses to the
client as `ConsoleGrants`; `filterAdminNav` drops denied destinations and any
group left empty. Control-level flags (`resolveConflicts`, `decideDerived`,
`writeContent`, `approveContent`, `publishContent`, `decideCertificates`,
`resolveAnomalies`) drive whether a form is rendered or a "your role can read,
not decide" notice is shown instead.

| Role | New destinations | Decisions |
|---|---|---|
| `ADMIN_SUPER` | all four | all |
| `MIGRATION_ENGINEER` | Governance, Migration | resolve conflicts, decide derived identities |
| `TRUST_REVIEWER` | Certificate review | decide certificates, resolve anomalies |
| `CONTENT_EDITOR` | Pages | write (no approve, no publish) |
| `CONTENT_PUBLISHER` | Pages | write, approve, publish |
| `READ_ONLY_ANALYST` | none | none |

This is display gating only. Every endpoint still gates on its own, so a stale
or forged grant list can only show a control that the API then refuses.

---

## 4. State contract

- **Loading.** Every load renders `ConsoleSectionSkeleton`, the same Skullet
  bones as `ConsoleSkeleton`, inside the screen's frame.
- **Empty.** Every list renders the shared `EmptyState` with the cause and the
  next action. The console does not load `maihan-pages.css`, so `.mp-state` was
  unstyled here; v22 maps it onto the console plate in `console-v22.css`
  (measured: 20 px radius, 1 px hairline, grid). This also fixes the 21 existing
  `EmptyState` sites.
- **Mutation.** Every mutation shows a `Notice` — `role="status"` on success,
  `role="alert"` on refusal — and then refreshes the list (and the detail where
  one is open).
- **Destructive / terminal actions.** Conflict resolution, both derived-identity
  decisions, certificate approve/reject, revision reject and page archive are
  confirm-gated with the record named in the prompt. Page publish is a state
  change that can be archived, so it is not confirmed.
- **Keys.** No new inline colour, radius, shadow, duration or font size. The
  token scan covers `console-v22.css`, the new components and the state sheet.

---

## 5. The endpoint found missing / broken

**`POST /api/v1/admin/cms/pages/{pageId}/submit` cannot submit a revision.**

- The route table (`src/api/routes.ts:261`) publishes the path with one
  parameter, `{pageId}`.
- `adminSubmitForReviewHandler` (`src/api/admin/cms-handlers.ts:198`) reads
  `ctx.params['revisionId']`.
- `lookupRoute` fills `params` from the path template, so the handler receives
  `''` and `repo.submitForReview({ revisionId: '' })` fails with
  `MISSING_REVISION`.

Consequence: no revision can move from `PENDING` to `IN_REVIEW` through the
route table, so `decideRevision` (which requires `IN_REVIEW`) and
`publishApproved` (which requires an approved head) cannot be reached through
the API either. `updateBlocks` does create a `PENDING` revision, but there is
no block editor in this console.

The screen states this where a `PENDING` revision is shown and does not render
a control that cannot work. Fixing it belongs in `api/` (read `pageId`, resolve
the page's head revision through the CMS repository, then submit) — outside this
task's "do not change `api/`" constraint, so it is reported, not patched.

Other reachability notes:

- The console's in-app login form posts to `/api/fresh-admin/login`, which does
  not exist in this branch; it is dead code because the server door
  (`/admin/login` → `/admin`) redirects before the client mounts. Pre-existing,
  untouched.
- `adminBulkCatalogue.tsx`, `AdminConflictResolution.tsx`,
  `AdminDerivedIdentityActions.tsx` and `AdminCertificateDecision.tsx` remain
  unmounted. Their behaviour is now covered by the console screens with the
  console's tokens and refresh model rather than the hard-coded palette and
  full-page reload those panels use. `AdminConsoleFresh.tsx` is also unmounted
  (legacy).
- Vendor orders and the vendor statement are still unreachable; the vendor
  portal is untouched by this phase, as instructed.

---

## 6. Measured gates

| Gate | Result |
|---|---|
| `pnpm --filter @maihan/web run typecheck` | **0** (exit 0) |
| `pnpm --filter @maihan/web run build`, `DATABASE_URL` unset | **0** (exit 0); `/console-preview` and `/console-preview/vendor` static |
| `pnpm --filter @maihan/web run test` | **635 passed / 21 skipped** (618 baseline + 17 new) |
| `node scripts/check-slop.mjs` | **clean** |
| `node apps/web/scripts/v21-token-scan.mjs` (scope extended to v22) | **clean**, 0 hits |
| axe WCAG 2.0/2.1/2.2 A+AA, `/console-preview` at 320/390/768/1440 | **0 nodes** (4/4 clean) |
| Horizontal overflow, same 4 | **0 px** (document and body) |
| Console errors, same 4 | **0** |
| New sections rendered on the sheet | **5** (Conflicts, Derived identities, Pages, Certificate review, Migration) |
| Gated redirect | `/admin` → `/admin/login` |
| Chrome drift | sidebar 22 px, nav row 44 px, header 56/64 px, table head 8.5 px, KPI 26 px, field 44 px — unchanged |

The GET and POST endpoints the screens call were also probed against the built
server: every one answers **401** before the DB seam, which proves the route
exists and the gate runs before any read.

---

## 7. Screenshots and what could not be captured

| File | What it is |
|---|---|
| `console-v22-390.png` | `/console-preview` full page at 390, including the five new section cards. |
| `console-v22-1440.png` | The same at 1440. |
| `audit.json` | Four measured rows: axe, overflow, offenders, nav labels, section titles, chrome, EmptyState resolution, gated redirect. |

The mounted screens are **session-gated**: `/admin/**` needs a live session whose
user carries an administrative role, and this build has `DATABASE_URL` unset.
They could not be screenshotted or axe-audited in their live state, and no blank
capture was substituted. What *is* measured:

1. the static sheet renders the same classes, tables, chips, forms, EmptyState
   and skeleton the mounted screens use, with the four new sections present;
2. the mounted components compile and build, and the new tests prove the rail
   and grant contract;
3. the door itself is measured (`/admin` → `/admin/login`).

Not measured on any state: a real session, live data, the dark theme inside the
console shell, and the rejection paths that need a live DB.

---

## 8. Re-run

```
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build          # DATABASE_URL unset
pnpm --filter @maihan/web run test
node scripts/check-slop.mjs
node apps/web/scripts/v21-token-scan.mjs
# next start -p 3231, then
BROWSER_CHANNEL=chrome node apps/web/scripts/v22-console-audit.mjs
```

`BROWSER_CHANNEL=chrome` uses the installed browser; the bundled Playwright
Chromium was not downloaded in this environment.
