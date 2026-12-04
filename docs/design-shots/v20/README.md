# v20 editorial and trust: one reading frame, one honest page

Phase 5 of the page theme. The eleven editorial and trust routes now sit on the
same frame, the same type scale and the same cards as the catalogue, and every
one of them ends on a real destination instead of a placeholder. Measured on the
production build (`next start`, `DATABASE_URL` empty) at 320, 390, 768 and 1440.

The brief for this phase: one `EditorialShell`, one article style, the canonical
tile on every index, a quiet close on every leaf, a real contact form on the
shared primitives, dedicated compositions for the two marketing pages, one calm
unsubscribe surface, and an honest empty state wherever no text exists.

---

## 1. What was built

| Surface | File | Role |
|---|---|---|
| `EditorialShell` | `components/system/EditorialShell.tsx` | `PageShell` + `PageMasthead` + one of three measures, an optional companion column and an optional closing block. Every converted route uses it. |
| `Prose` | `components/system/Prose.tsx` | The one article style: measure, rhythm, first paragraph, type scale. Pages supply semantic children only. |
| `EditorialCard` | `components/system/EditorialCard.tsx` | The record card's sibling for a written entry: same tray, mount, kind label, name, one anchor and focus ring. |
| `ArticleSections` | `components/editorial/ArticleSections.tsx` | Renders a content record's sections and fact lists inside `Prose`, without adding a sentence. |
| `NextReading` | `components/editorial/NextReading.tsx` | The quiet close: one heading, one or two real destinations, on the shared taxonomy link. |
| `NotPublished` | `components/editorial/NotPublished.tsx` | The honest empty state: what is missing at this address, and the way back. |
| `ContactForm` | `components/editorial/ContactForm.tsx` | The one contact form (client island), on `Label` / `Input` / `Button` / `Notice`. |
| `UnsubscribePanel` | `components/editorial/UnsubscribePanel.tsx` | One field, one button, one confirmation (client island). |
| `splitKicker`, `formatPublishedDate`, `aboutHref` | `components/editorial/{kicker,format,links}.ts` | The content record's own words, kept unambiguous. |
| The editorial block | `styles/maihan-pages.css` (`phase5:editorial` markers) | Every rule, reading a token declared on `:root`. |

Deleted, because every consumer was converted: `components/mgh/content/ComingSoon.tsx`,
`ContactViewingFormClient.tsx`, `UnsubscribeForm.tsx`. No route renders the
`portal-premium` content frame any more.

---

## 2. The EditorialShell

```
PageShell                          paper stage, 1280, one 28 px plate
  PageMasthead                     crumbs, eyebrow, H1, lede, meta, one action
  .mp-editorial                    measure + optional aside
    .mp-editorial__column          the reading column (or the full plate)
    .mp-editorial__aside           300 px from 1200, stacked below it
  .mp-editorial__after             a closing block outside the measure
```

| Measure | Width | Used by |
|---|---|---|
| `prose` (default) | 68ch | every leaf, the about index, the narrow empty states |
| `narrow` | 50ch | unsubscribe |
| `wide` | the full plate | every index, the two marketing pages, contact, the salon leaf |

The split places a **300 px** companion column from **1200 px** and stacks it
below that width, so the reading column keeps its 68ch measure instead of being
squeezed to 58ch at 1440. The companion column is never hidden on a phone.

---

## 3. The prose spec

One article style, declared once. A page that writes a paragraph, a heading, a
list or a link gets these; no page declares a prose colour, size, margin or
measure of its own.

| Role | Token | Renders (1440) |
|---|---|---|
| Page H1 | `--mp-fs-h1` | 54px / 1.06 |
| Article h2 | `--mp-fs-article-h2` | `clamp(22px, 2.3vw, 28px)` → 28px / 1.18 |
| Article h3 | `--mp-fs-h3` | 19px / 1.3 |
| Opening paragraph | `--mp-fs-article-lead` | 18px / 28 |
| Body | `--mp-fs-body` | 16px / 26 |
| Measure | `--mp-measure` | 68ch |
| Paragraph gap | `--mp-prose-gap` | 18px |
| Section interval | `--mp-prose-block` | 40px |

Rhythm:

- **First paragraph.** `Prose`'s `lead` (or a first-child paragraph) is one step
  above the body. It is the only paragraph set that way.
- **Heading to its block.** 12 px. **Section to section.** 40 px. **Paragraph to
  paragraph.** 18 px. **List item to list item.** 8 px.
- **Lists.** Disc and decimal markers restored explicitly (a global reset removes
  them), in `--mp-gold-ink`, with a 1.25em indent.
- **Blockquote.** Montserrat 500 at 19px, a 2 px gold rule, 20 px inset. The
  style is specified and defined; **no fixture content is a quotation**, so none
  renders and no quotation was invented to demonstrate it.
- **Inline links.** Ink text with a gold underline at rest; hover moves to
  `--mp-gold-ink`. The word never drops below the body contrast.
- **Measure behaviour.** 25.4ch at 320 and 32.6ch at 390 (the viewport is
  narrower than the measure), 67.3ch at 768, **68.1ch at 1440**.

The cascade note that cost the most: `body .golden-cloud-gallery h2` is one class
and two elements, so `.mp-prose h2` lost and every article h2 rendered at 48px
until the article rules were scoped as `.mp-page .mp-prose h2`. The same
two-class scope was applied to `.mp-next__title` and `.mp-ledger__name`.

---

## 4. The routes

| Route | Shell | Opening | Body | Close |
|---|---|---|---|---|
| `/about` | prose | `PageMasthead` | `Prose` + `ArticleSections` | `SectionHeader` + 2 `EditorialCard` |
| `/about/[aboutSlug]` | prose | masthead, kicker eyebrow | `Prose` + `ArticleSections` | `NextReading` |
| `/blog` | wide | masthead + count | `SectionHeader` + 3 `EditorialCard` | — |
| `/blog/[postSlug]` | prose | masthead + date/author | `Prose` (lead + paragraphs) | `NextReading` |
| `/education` | wide | masthead | `SectionHeader` + 3 `EditorialCard` | — |
| `/education/[[...path]]` (article) | prose | masthead + updated/reading time | `Prose` + `ArticleSections` | `NextReading` |
| `/policy` | wide | masthead + count | `SectionHeader` + 5 `EditorialCard` | — |
| `/policy/[policySlug]` | prose | masthead, kicker eyebrow | `Prose` + `ArticleSections` | `NextReading` |
| `/showrooms` | wide | masthead + count | `SectionHeader` + 3 `EditorialCard` | `SectionHeader` + one action |
| `/showrooms/[showroomSlug]` | wide + aside | masthead | `Prose` (description, capabilities, protocol) | companion address/hours + `NextReading` |
| `/contact` | wide + aside | masthead | form panel; companion column: the observed address | — |
| `/financing` | wide + aside | masthead | term sheet (3 rows); companion column: "At a glance" + one action | — |
| `/protection-plan` | wide + aside | masthead | care schedule (3 rows); companion column: "At a glance" + one action | — |
| `/unsubscribe` | narrow | masthead | one panel | the confirmation replaces the form |

### Theme conformance

| Route | `EditorialShell` | `PageMasthead` | `SectionHeader` | `EditorialCard` | `Prose` | Shared states |
|---|---|---|---|---|---|---|
| `/about` | ✓ | ✓ | ✓ | ✓ ×2 | ✓ | — |
| `/about/[slug]` | ✓ | ✓ | — | — | ✓ | `EmptyState` |
| `/blog` | ✓ | ✓ | ✓ | ✓ ×3 | — | `EmptyState` |
| `/blog/[slug]` | ✓ | ✓ | — | — | ✓ | `EmptyState` |
| `/education` | ✓ | ✓ | ✓ | ✓ ×3 | — | `EmptyState` |
| `/education/...` | ✓ | ✓ | — | — | ✓ | `EmptyState` |
| `/policy` | ✓ | ✓ | ✓ | ✓ ×5 | — | `EmptyState` |
| `/policy/[slug]` | ✓ | ✓ | — | — | ✓ | `EmptyState` |
| `/showrooms` | ✓ | ✓ | ✓ ×2 | ✓ ×3 | — | `EmptyState` |
| `/showrooms/[slug]` | ✓ | ✓ | — | — | ✓ | `EmptyState` |
| `/contact` | ✓ | ✓ | — | — | — | `Notice` ×2 |
| `/financing` | ✓ | ✓ | ✓ | — | — | — |
| `/protection-plan` | ✓ | ✓ | ✓ | — | — | — |
| `/unsubscribe` | ✓ | ✓ | — | — | — | `Notice` ×2 |

### The editorial tile

Same geometry as `RecordCard` (20 px tray, 4 px mount, a 16 px band radius, the
masked gold hairline, the 2 px dark-gold focus ring, one anchor, one tab stop),
same body order (kind → name → line of text → action), same hover (a 2 px lift,
never a scale). It carries **no media**: a written entry has no photograph, and
filling a media window with a stone would claim an image the piece does not
have. The band holds the entry's own kind and date.

---

## 5. The two marketing compositions

**`/financing` is a term sheet, not three cards.** A left column of three ledger
rows (label, name, body, hairline between) and a 300 px "At a glance" column
that states what it is, who it is for, how it starts, and one action.

**`/protection-plan` is a care schedule.** The same ledger in its plain form
(name, body), with an "At a glance" column (who it is for, where, how to arrange
it) and one action.

Neither page adds a rate, a term or a guarantee. The three financing terms and
the three care items are the client-approved copy the routes already carried,
reproduced verbatim apart from sentence casing. One claim was not carried
forward, and nothing was added:

- the old financing lede promised "3-, 6-, and 12-month schedules" while its
  three terms describe a 50/50 commission split, a three-month tranche schedule
  and a credit line. The new lede describes what the terms actually say, so the
  unexplained 6- and 12-month claim is gone.
- no calculator, example payment, APR comparison or approval promise was added.
  The note under the term sheet says the schedule is agreed case by case and
  that nothing on the page is a quote.

---

## 6. Contact and unsubscribe

**Contact.** The form is `Label` + `Input` + `Button` with the shared `Notice`
for both outcomes. Fields: name, email, salon, an optional date, an optional
message. Nothing is pre-filled: the old form shipped a specimen reference
(`MG-TZ-0131`) and a date (`2026-11-04`) as defaults, which presented invented
values as the visitor's own. The endpoint and payload are unchanged
(`POST /api/fresh/leads`, `source: 'viewing_request'`); `?salon=` and `?sku=`
still arrive from a record page, and a salon that is not one of the three is
ignored rather than echoed back.

The only contact details printed are the **observed** organization identity from
`lib/jsonld.ts`: 608 5th Avenue, 11th Floor Penthouse, New York, NY 10020 and
+1-212-804-9994. No email address was invented. The per-salon telephone numbers
in the fixture content are **not** printed anywhere in this phase, because they
are demo values and the brief forbade inventing contact numbers; the salon pages
carry the address, the hours and one route to the house.

**Unsubscribe.** One panel: the email field, one sentence about what the change
covers, one button, then the confirmation in the same surface. The old copy
promised "Subscribe again from any page footer", but the footer renders no
newsletter form (`FooterJournalForm` is not mounted anywhere), so the new copy
does not make that promise.

---

## 7. Every page that is honest-empty, and why

The H1 states the status; the block states what is missing at the address and
offers the way back to the pages that exist. Nothing is written to fill the gap.

| Address | State | Reason |
|---|---|---|
| `/about/<unknown>` | "No house page at this address." | no `ABOUT_PAGES` record for the slug |
| `/blog/<unknown>` | "No journal piece at this address." | no `BLOG_POSTS` record for the slug |
| `/policy/<unknown>` | "No policy at this address." | no `POLICY_PAGES` record, including the accessor's alias map (`privacy`, `terms`, `returns`, `treatment`, `ethics`) |
| `/showrooms/<unknown>` | "No salon at this address." | no `SHOWROOMS` record for the slug |
| `/education/<unknown path>` | "No note at this address." | no `EDUCATION_ARTICLES` record for the path or its last segment |

The about index has the same guard for a missing index record, and the four
indexes (`/blog`, `/policy`, `/showrooms`, `/education`) guard an empty list.
Those five guards are **not reachable** in this build because every content set
has records, so they are not measured. The five measured empty states are the
five leaf routes above.

The content itself is the repo's existing fixture layer
(`lib/mgh/fixtures/content.ts`), the same layer the catalogue renders. The
source archive extracted **no** content (`[OBSERVED][DEFECT D5]`: the package's
`content/` directories are empty), so none of this text is presented as observed
source copy. The site-wide "Demo content" badge is unchanged and is the visible
notice that fixture content is illustrative.

---

## 8. Measured gates

| Gate | Result |
|---|---|
| Typecheck (`tsc -b`) | **0 errors** |
| Build, `DATABASE_URL` empty | **exit 0** |
| Tests (`vitest run`) | **618 passed / 21 skipped** (62 files passed, 2 skipped) |
| `node scripts/check-slop.mjs` | **clean** |
| `node apps/web/scripts/v20-token-scan.mjs` | **clean** (0 raw colour, radius, shadow, duration or font size in the phase5 block or the new components) |
| axe (WCAG 2.0/2.1/2.2 A+AA) | **0 violation nodes** across 22 states × 4 widths = **88 page loads** |
| Horizontal overflow | **0 px** at 320/390/768/1440 (max 0) |
| Clipped layout containers | **0** (editorial, column, prose, card, band, form, panel, ledger row, aside, taxon, state, deflist) |
| `<h1>` per state | **1** in every state |
| `<main>` per document | **1** in every state |
| `aria-current="page"` in the crumb | exactly **1** in every state |
| Prose measure | 68.1ch at 1440, 67.3ch at 768, viewport-bound at 390 (32.6) and 320 (25.4); **0 states above 72ch** |
| First-paragraph treatment | **0 failures** (the lead is 18px against a 16px body in every prose state) |
| Editorial tiles | **0 tiles without exactly one anchor** |
| Targets under 24 px | **0** (WCAG 2.5.8). 36 inline links in prose and notes are recorded as exempt inline targets; the only non-inline targets under 44 px are the shared breadcrumb links at 32 px, as on every converted route since v16 |
| Internal links | **24 destinations, 0 failing**, 0 redirects (redirects disabled; `/account` tagged as the signed-out door) |
| Broken images | **0** |
| Console errors | **4**, all deliberate: the `contact-error` fixture answers 500 at each width. No unexpected error on any state |
| axe "incomplete" | 1,811 nodes, dominated by colour-contrast checks over CSS gradients (the plate hairline, the composed media plate), which axe cannot resolve. The token pairs used here were checked with the WCAG formula: ink 17.11:1, muted 6.32:1, gold ink 7.07:1 on `#FFFDF8`, white on the gold CTA 4.57–5.95:1 |

### Initial JS, before and after

Same method as `check-bundle-budgets.mjs`, v18 and v19: `rootMainFiles` plus the
route's client-reference chunks, gzipped from the exact bytes. "Before" is the
v19 build at `HEAD` measured with `v20-initial-js.mjs` before the first edit;
both files are in this folder (`initial-js-before.json`, `initial-js-after.json`).

| Route | Before | After | Delta |
|---|---:|---:|---:|
| `/about`, `/about/[aboutSlug]` | 174.4 KB each | 173.3 KB each | **−1.1** each |
| `/blog`, `/blog/[postSlug]` | 174.4 KB each | 173.3 KB each | **−1.1** each |
| `/education/[[...path]]` | 174.4 KB | 173.3 KB | **−1.1** |
| `/policy`, `/policy/[policySlug]` | 174.4 KB each | 173.3 KB each | **−1.1** each |
| `/showrooms`, `/showrooms/[slug]` | 174.4 KB each | 173.3 KB each | **−1.1** each |
| `/contact` | 177.0 KB | 174.8 KB | **−2.2** |
| `/financing` | 173.2 KB | 173.3 KB | +0.1 |
| `/protection-plan` | 173.2 KB | 173.3 KB | +0.1 |
| `/unsubscribe` | 174.0 KB | 174.3 KB | +0.3 |
| **13 route entries** | **2,267.0 KB** | **2,255.4 KB** | **−11.6** |

What that is, and what it is not:

- **No new client boundary.** `'use client'` was added to no module. The two
  client files this phase wrote replace two client files it deleted, so the
  route group's island count is unchanged.
- **Nine routes shed the old content frame.** `ComingSoon` imported
  `ClientSurface`; deleting it removes that module from every leaf. The +0.1 KB
  on `/financing` and `/protection-plan` and the +0.3 on `/unsubscribe` are
  webpack repartition, not new source: those routes have no client component at
  all except the unsubscribe island, and no dependency was added.
- The chunk count moved 14 → 15 on the static routes, the same repartition v17
  and v18 recorded on untouched routes.

---

## 9. Deliberate deviations and known conditions

1. **The leaf masthead has no description.** The record's lede is the article's
   opening paragraph, not a second one under the H1. The masthead carries the
   eyebrow, the title and the record's own facts; the body starts with the lede
   at the lead step. An index keeps its masthead lede because its body is a list.
2. **The showroom leaf is a split, not a single column.** A salon is data and
   prose: the address and hours sit in the companion column, the description,
   capabilities and security protocol in the reading column. It still ends on
   `NextReading`.
3. **`/contact` and the two marketing pages print one action each.** Financing:
   "Arrange a conversation". Protection: "Arrange a service visit". The contact
   page's action is the form's submit. Secondary links in a closing note are
   plain prose links, not a second CTA.
4. **The per-salon telephone numbers are not printed.** They are fixture values
   (including an obvious 555 number) and the brief forbade invented contact
   numbers. The observed organization telephone is printed once, on `/contact`.
5. **The fixture's own punctuation is preserved.** Two blog paragraphs and a
   policy paragraph contain an em dash; they are the content's punctuation, not
   copy this phase wrote. No new sentence in this phase uses one.
6. **`FooterJournalForm` remains unmounted and unused.** It was not rendered
   before this phase either; the unsubscribe copy no longer claims it exists.
7. **The demo notice is fixed at the bottom of the viewport** and covers the
   lowest ~110 px of a phone screen. It is a required, pre-existing notice; the
   full-page captures pin it to the end of the document.
8. **The index-level empty guards are unmeasured.** Every content list has
   records in this build, so the five index `EmptyState` guards cannot be
   reached without emptying the fixture module. The five reachable empty states
   are measured at all four widths.

---

## 10. Screenshots

At 390 and 1440, full page, the demo notice pinned to the end of the document,
44 files:

- `about-*`, `about-leaf-*`, `about-empty-*`
- `blog-*`, `blog-leaf-*`, `blog-empty-*`
- `education-*`, `education-leaf-*`, `education-empty-*`
- `policy-*`, `policy-leaf-*`, `policy-empty-*`
- `showrooms-*`, `showroom-leaf-*`, `showroom-empty-*`
- `contact-*`, `contact-sent-*`, `contact-error-*`
- `financing-*`, `protection-plan-*`
- `unsubscribe-*`, `unsubscribe-sent-*`

`audit.json` holds every per-state × width measurement: axe violations and
incompletes, overflow, clipped containers, the shell counts, the prose measure in
characters, the type scale, the lead treatment, the tile anchors, crumbs,
targets, links and the console log. `link-check.json` holds the 24 destinations,
their statuses and the tagged one. `initial-js-{before,after}.json` hold the two
bundle measurements.

---

## 11. Reproduce

```bash
pnpm --filter @maihan/web run typecheck
pnpm --filter @maihan/web run build            # DATABASE_URL unset
pnpm exec next start -p 3220                   # DATABASE_URL unset

BASE_URL=http://localhost:3220 BROWSER_CHANNEL=chrome \
  node apps/web/scripts/v20-page-audit.mjs
BASE_URL=http://localhost:3220 BROWSER_CHANNEL=chrome \
  node apps/web/scripts/v20-link-check.mjs
node apps/web/scripts/v20-initial-js.mjs
node apps/web/scripts/v20-token-scan.mjs
node scripts/check-slop.mjs
pnpm --filter @maihan/web run test
```

`BROWSER_CHANNEL=chrome` (or `msedge`) runs the audits on an installed channel
when Playwright's bundled Chromium is not present. The numbers above were
measured on Chrome 158.
