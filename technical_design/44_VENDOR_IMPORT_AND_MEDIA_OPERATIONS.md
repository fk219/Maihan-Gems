# 44 VENDOR IMPORT AND MEDIA OPERATIONS

**Status:** Approved operating architecture (2026-11-28).
**Companions:** `technical_design/41` (catalogue), `42` (semantic codes), `43`
(platform increments), `docs/adr/ADR-038-catalogue-sellability-and-vendor-import.md`.
**Purpose:** one repeatable path for every product that enters the platform —
house-created, vendor-submitted, or bulk-imported — including its media.

---

## 1. Three product-creation paths, one catalogue

| Path | Who | Entry point | Ledger |
|---|---|---|---|
| House product | Admin / catalogue manager | admin console or seed tool | direct catalogue row |
| Vendor submission | Vendor portal | `POST /vendors/{code}/submissions` | `fresh.vendor_submissions` |
| Bulk feed | Ops | `import:vendors` CLI | `fresh.vendor_submissions` |

All three obey the same rules:

- our semantic code is minted by the platform, never supplied by a vendor;
- `vendor_ref` is the vendor's own reference and is never rendered publicly;
- only an approved row enters `fresh.gemstones` / `fresh.products`;
- the raw source record is preserved in `vendor_submissions.payload`;
- media is attached after the catalogue row exists;
- in-stock items start `DRAFT`; sold stock is `SOLD`, quantity `0`, and remains
  visible in the sold archive.

## 2. Vendor identity

| Rule | Value |
|---|---|
| Vendor code | `V-{CC}-{NNN}`, system-minted per country |
| Starlanka | `V-TH-001` in a clean database |
| Gemstock | `V-TH-002` in a clean database |
| House | `HQ` segment; `vendor_id NULL` |
| Vendor reference | `SL-AB0237`, `GS-5841` — private to admin/vendor |
| Vendor onboarding | `vendor_onboarding.status='APPROVED'`, vendor `ACTIVE` |
| Vendor auth | password/API key issued after onboarding; never imported from a feed |

Two vendors may both use `RB-123`; one vendor may not repeat its own reference.
The database enforces `UNIQUE (vendor_id, vendor_ref)`.

## 3. Repository folder architecture

```text
apps/
  fresh-api/
    src/
      import-vendors.ts          # current first-load CLI
      import/                    # future split once a second feed lands
        README.md
        types.ts                 # feed contract + normalised record
        vocabulary.ts            # variety/colour/origin/shape/clarity/treatment maps
        codes.ts                 # minting + slug rules
        catalogue.ts             # gemstone / set / ready-made inserts
        set.ts                   # product_set_members
        media.ts                 # R2 + ImageKit ingest
        report.ts                # counts, gates, failure report
    package.json                 # import:vendors, migrate, test

tools/
  vendor-import/
    README.md                    # runbook + folder rules
    manifests/                   # generated batch manifests (gitignored content)
    samples/                     # tiny redacted samples only
    reports/                     # generated reports (gitignored content)

var/                           # local development only, never committed
  imports/{batch}/
    source.json
    media-manifest.jsonl
    failures.jsonl
    report.json
  media/                       # local media driver fallback

docs/
  fresh-schema/                # numbered DDL; never edit an applied file
  adr/                         # decisions; ADR-038 covers this pipeline
technical_design/              # authoritative architecture
```

Rules:

1. A new feed adapter goes under `apps/fresh-api/src/import/` and reuses the
   existing vocabulary/code/catalogue modules. Do not copy the first importer.
2. Source files and generated manifests live under `var/imports/` and are never
   committed. Only tiny, redacted samples belong in `tools/vendor-import/samples`.
3. A schema change is a new numbered migration in `docs/fresh-schema/` plus an
   ADR when it changes a business rule. Applied files are not edited.
4. A new runtime dependency or external service needs an ADR before use.

## 4. Import pipeline

```text
feed file (JSON/CSV)
  -> parse + normalise
  -> pre-flight: file hash, record count, vendor split, duplicate vendor_refs
  -> vocabulary resolution (variety, colour, origin, shape, clarity, treatment)
  -> mint codes (G-/P-/T-/J-)
  -> insert catalogue row + price_history
  -> insert vendor_submissions row (APPROVED, resulting_ref, raw payload)
  -> post-insert gates
  -> COMMIT (--apply) or ROLLBACK (--check)
  -> media ingest (separate command)
  -> review + activate in-stock rows
```

### 4.1 Transaction rule

The importer uses **one transaction**. Any constraint error, unresolved
vocabulary item or verification mismatch rolls the whole batch back. There is no
partial catalogue and no silent quarantine.

### 4.2 First-load rule

The current CLI refuses to run when `fresh.gemstones`, `fresh.products`,
`fresh.vendor_submissions` or `fresh.price_history` already contain rows. A
re-import requires a reviewed reset/reload procedure, not a blind rerun.

### 4.3 Non-importable records

A record that cannot become an honest catalogue row is written to
`vendor_submissions` with `status='REJECTED'` and a reason. It is never silently
dropped. The source payload stays intact for review.

The Starlanka/Gemstock first load has three such records:

| Ref | Reason |
|---|---|
| `SL-ST2287` | source page empty; no title or weight |
| `SL-PA1687` | source page empty; no title or weight |
| `GS-8304` | crushed-stone pair; no determinable variety |

## 5. Naming rules

| Entity | Format | Example |
|---|---|---|
| Gemstone single | `G-{FAM}-{VAR}-{CCVV}-{NNNNN}` | `G-COR-RUB-TH001-00001` |
| Matched pair | `P-{FAM}-{VAR}-{CCVV}-{NNNNN}` | `P-BER-AQU-TH001-00001` |
| Set of stones | `T-{FAM}-{VAR}-{CCVV}-{NNNNN}` | `T-BER-AQU-TH002-00001` |
| Ready-made | `J-{JT}-M-{MET}-{CCVV}-{NNNNN}` | `J-R-M-W18-TH002-00001` |
| Vendor | `V-{CC}-{NNN}` | `V-TH-001` |
| Slug | kebab-case title + vendor ref | `blue-moonstone-348-78ct-sl-ab0237` |
| Media object | `media/{sha256}.{ext}` | `media/9f2c…e1.jpg` |
| Private certificate | `certificates/{sha256}.{ext}` | `certificates/4a1b…c9.jpg` |
| Import batch | `{vendor-or-feed}-{YYYY-MM-DD}` | `vendor-import-2026-11-28` |

Semantic codes are immutable at birth. A corrected composition gets a new code;
live attributes (price, status, weight, colour) stay in the database.

## 6. Media operations

### 6.1 Topology

| Layer | Service | Purpose |
|---|---|---|
| Public originals | Cloudflare R2 public bucket | product images, videos, 3D models |
| Delivery | ImageKit in front of R2 | resize, crop, WebP/AVIF, focal points |
| Private documents | R2 private bucket | certificates, reports, appraisals |
| Video | R2 public bucket + Cloudflare CDN | no ImageKit video processing at launch |
| Local dev | `var/media` | offline fallback only |

### 6.2 Selection and limits

- Display limit: **10 images, 5 videos/GIFs, 2 3D models** per item.
- The full source gallery stays in `vendor_submissions.payload`; overflow is not
  lost.
- Deduplicate by normalised URL and SHA-256; keep the largest original.
- Primary image is the first valid image; the rest become `GALLERY`.
- A missing image is recorded as `FAILED` with a reason. The item still imports;
  the storefront shows an honest pending placeholder, never a stock photo.

### 6.3 Processing

```text
HEAD/GET source
  -> sniff magic bytes (not Content-Type)
  -> reject HTML/error pages, non-images, oversized files
  -> strip EXIF/GPS
  -> SHA-256
  -> R2 put (content-addressed; skip if present)
  -> ImageKit delivery URL
  -> fresh.assets row (selected subset)
```

Certificates never go through ImageKit. They are uploaded to the private R2
bucket, and the application signs a short-lived URL after authorization. A
certificate row must have a number or a document; otherwise the lab claim stays
in the payload.

### 6.4 Media manifest

Every batch writes `var/imports/{batch}/media-manifest.jsonl`:

```json
{"vendor_ref":"SL-AB0237","source_url":"https://…","sha256":"…","kind":"IMAGE","r2_key":"media/…jpg","state":"READY","bytes":123456,"width":1024,"height":1024}
```

States: `PENDING`, `FETCHING`, `VALIDATING`, `READY`, `FAILED`, `SKIPPED`.
Every source record ends in a terminal state with a reason.

## 7. Status and activation

| Situation | Catalogue state | Quantity | Purchasable |
|---|---|---|---|
| In stock, priced | `DRAFT` → `ACTIVE` after review | 1 | only `ACTIVE` + priced |
| In stock, price on request | `DRAFT` → `ACTIVE` | 1 | no; shows “Price on request” |
| Sold / historical | `SOLD` | 0 | no; sold archive |
| Hidden / retired | `ARCHIVED` | 0 | no |

Sold items keep their historical price and media. They are never deleted.
Activation is a review action, not an import side effect.

## 8. Verification gates

A bulk import is accepted only when all of these hold inside the transaction:

1. Record count equals the file count minus explicitly rejected records.
2. Vendor split equals the feed profile.
3. Every gemstone has a variety and a vendor.
4. Every code matches its entity prefix (`G-`, `P-`, `T-`, `J-`).
5. `SOLD` rows have quantity `0`; `DRAFT` rows have quantity `1`.
6. Every approved submission has a `resulting_ref`; every rejected one does not.
7. Set products have no jewellery type; ready-made products have one.
8. `price_history` has one row per priced entity.
9. No duplicate `(vendor_id, vendor_ref)` or semantic code.
10. The transaction commits only if every gate passes.

## 9. Runbook

```bash
# 1. Apply migrations to the approved dev branch
DATABASE_URL=... pnpm --filter @maihan/fresh-api run migrate

# 2. Full dry run — writes then rolls back
pnpm --filter @maihan/fresh-api run import:vendors -- \
  --file "D:\Downloads\products_normalized (2).json" --check

# 3. Apply — one transaction, gates before commit
pnpm --filter @maihan/fresh-api run import:vendors -- \
  --file "D:\Downloads\products_normalized (2).json" --apply

# 4. Pilot one vendor / a small slice
... --check --vendor starlanka --limit 20
```

**Never** run `--apply` without a passing full `--check`, a current Neon branch
snapshot, and a recorded batch id.

## 10. Future additions

- CSV/XLSX feed adapter with the same validation gates.
- Vendor-portal bulk upload that writes `vendor_submissions` only; approval
  remains an admin action.
- Resumable media jobs with a `media_ingest` table if the manifest file becomes
  the bottleneck.
- Price-list imports that append to `price_history` without rewriting the
  catalogue.
- A second marketplace feed must reuse the vocabulary and code modules, not fork
  the importer.
