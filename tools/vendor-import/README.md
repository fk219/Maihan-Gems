# Vendor import tooling

Operating runbook for bulk vendor catalogues. The authoritative design is
`technical_design/44_VENDOR_IMPORT_AND_MEDIA_OPERATIONS.md`.

## Current command

The first-load CLI lives in `apps/fresh-api/src/import-vendors.ts`:

```bash
DATABASE_URL=... pnpm --filter @maihan/fresh-api run import:vendors -- \
  --file "D:\Downloads\products_normalized (2).json" --check
```

`--check` performs the entire write path inside one transaction and rolls it
back. `--apply` performs the same work and commits only if every verification
gate passes.

Optional flags:

```text
--vendor starlanka|gemstock
--limit N
--batch vendor-import-YYYY-MM-DD
```

## Attach media

After the catalogue is committed, attach the vendor source media into
`fresh.assets` (10 images / 5 videos per item):

```bash
pnpm --filter @maihan/fresh-api run media:attach -- --check
pnpm --filter @maihan/fresh-api run media:attach -- --apply
```

The URLs stay vendor-hosted for the interim; the R2/ImageKit ingest replaces
them later without changing the catalogue rows.

## Compress media

The staged library is converted before upload so the whole media set fits the
R2 free tier and stays under the 9.5 GB budget:

```bash
# Images: WebP q80
pnpm --filter @maihan/fresh-api run media:convert

# Videos: HEVC via Intel Quick Sync, 1920 px cap, ICQ 28
pnpm --filter @maihan/fresh-api run media:hevc -- --concurrency 3

# Software fallback (no Quick Sync, or a deliberate quality pass)
pnpm --filter @maihan/fresh-api run media:h265

# Verify coverage, codec, dimensions, duration and faststart
pnpm --filter @maihan/fresh-api run media:verify-hevc
```

Outputs are resumable and land outside Git:

```text
var/media/converted/images/*.webp
var/media/converted/videos-hevc/*.mp4
var/imports/media-hevc/manifest.jsonl
var/imports/media-hevc/verification.json
```

Quick Sync rejects unusually tall or high-resolution sources; the converter
falls back to `libx265` per file and records `engine` and `fallback` in the
manifest. A source taller than 1920 px is scaled down with preserved aspect
ratio before encoding.

Current converted library (2026-12-02): 33,146 WebP images (1.68 GB) + 6,602
HEVC videos (5.61 GB) = **7.28 GB**, from 25.2 GB of source media. Every video
is HEVC, at or below 1920 px, faststart, with zero missing or failed outputs.

## Upload to R2

Buckets:

| Bucket | Contents | Access |
|---|---|---|
| `maihan-gems-public` | product images and videos | public via the bucket's `r2.dev` domain |
| `maihan-gems-private` | certificates, appraisals | private; signed URLs only |

The upload token is an account R2 API token named `maihan-media-upload`,
scoped to these two buckets with **Object Read & Write** and no other
permissions. Its S3 keys live outside the repository; never commit them.

Keys are laid out one-to-one with `fresh.assets`:

```text
media/images/{asset_id}.webp
media/videos/{asset_id}.mp4
```

Upload with rclone (resumable; rerun to fill gaps):

```bash
rclone copy var/media/converted/images r2:maihan-gems-public/media/images \
  --transfers 32 --checkers 64 --size-only --s3-no-check-bucket \
  --header-upload "Cache-Control: public, max-age=31536000, immutable"

rclone copy var/media/converted/videos-hevc r2:maihan-gems-public/media/videos \
  --transfers 32 --checkers 64 --size-only --s3-no-check-bucket \
  --header-upload "Cache-Control: public, max-age=31536000, immutable"
```

Then point the database at the bucket origin:

```bash
pnpm --filter @maihan/fresh-api run media:r2-cutover -- \
  --base https://pub-93adf064d5c74f2a88cdb98024ee9d6e.r2.dev --check
pnpm --filter @maihan/fresh-api run media:r2-cutover -- \
  --base https://pub-93adf064d5c74f2a88cdb98024ee9d6e.r2.dev --apply
```

`--apply` writes a rollback copy of every previous URL to
`var/imports/r2-cutover/` and verifies that all image/video rows point at the
new origin before committing.

Verify the live origin end to end:

```bash
pnpm --filter @maihan/fresh-api run media:verify-r2 -- \
  --base https://pub-93adf064d5c74f2a88cdb98024ee9d6e.r2.dev
```

The `r2.dev` domain is Cloudflare's development endpoint and is rate-limited.
Before public launch, put a custom media domain or ImageKit in front of the
bucket and rerun the cutover with the new base.



## Recover settings catalogue

The vendor feed does not contain jewellery settings. They come from the
original Natural Gemstones archive plus a live re-read of every setting page:

```text
naturalgemstones/naturalgemstones_dump/reverse_engineered/data/urls.jsonl
  -> 10,772 setting listing URLs
var/imports/settings-live/urls.json
  -> 951 designs / 10,349 (design, metal) variants
var/imports/settings-live/crawl.jsonl
  -> title, description, price, images, final URL, soft-404 flag
var/imports/settings-live/resolved.jsonl
  -> Nuxt-state price for pages whose price was a variable reference
```

Import and verify:

```bash
pnpm --filter @maihan/fresh-api run settings:import -- --check
pnpm --filter @maihan/fresh-api run settings:import -- --apply
pnpm --filter @maihan/fresh-api run settings:verify
```

Current result (2026-12-05): **10,349 variants / 951 designs**, of which
**10,328 are ACTIVE** with a positive USD price and a PRIMARY image, and
**21 are ARCHIVED** (19 pages now redirect to the homepage, 2 return HTTP 502).
There are **39,527 setting image assets** (WebP on R2) and **10,328
price-history rows**. With vendor media and the 18 recovered assets, the whole
library is **79,293 assets / 8.01 GB on R2**.

Price extraction is deterministic: the numeric `price:` in the rendered Nuxt
state is used, and the regex price was validated against the state price on 10
random variants (10/10 matched). The **39,527 setting images** are converted to
WebP q80 and uploaded to `maihan-gems-public/media/settings/{asset_id}.webp`:
**2.09 GB → 721 MB (65.4% saved)**, with `fresh.assets.url` cut over to R2.

Shape compatibility is populated only from observed DYO configurations:

```bash
pnpm --filter @maihan/fresh-api run settings:shapes -- --check
pnpm --filter @maihan/fresh-api run settings:shapes -- --apply
```

This reads the 9,812 `/design-your-own/review/` URLs, extracts the setting SKU
and the chosen stone shape, and inserts only pairs that actually occurred:
**5,182 observed pairs covering 3,539 settings and 11 shapes**. `asscher-octagon`
is skipped because it is not a `fresh.shapes` member; nothing is inferred.

Setting images conversion and R2 cutover:

```bash
pnpm --filter @maihan/fresh-api run settings:media -- --concurrency 32
rclone copy var/media/converted/settings r2:maihan-gems-public/media/settings \
  --transfers 32 --checkers 64 --size-only --s3-no-check-bucket \
  --header-upload "Cache-Control: public, max-age=31536000, immutable"
pnpm --filter @maihan/fresh-api run settings:r2-cutover -- --base https://pub-… --check
pnpm --filter @maihan/fresh-api run settings:r2-cutover -- --base https://pub-… --apply
pnpm --filter @maihan/fresh-api run settings:verify-media -- --base https://pub-…
```

Mixed-metal source URLs contain HTML-escaped `&amp;`; both the importer and the
converter normalize it to `&` before fetching.

`setting_compatible_shapes` remains empty for settings with no observed DYO
configuration: the archived setting pages do not contain a shape-compatibility
matrix, and none was invented. The storefront must treat an empty list as
"ask the gemologist" rather than "all shapes".

## Recover live gaps

Three records rejected at first load were re-read from their live vendor pages
on 2026-12-05. The live pages expose actual JSON-LD Product data and images:

```bash
pnpm --filter @maihan/fresh-api run recover:gaps -- --check
pnpm --filter @maihan/fresh-api run recover:gaps -- --apply
```

| First-load ref | Recovered as | Status | Price | Images |
|---|---|---|---:|---:|
| `SL-PA1687` | `G-TOU-PRB-TH001-00527` Neon Blue Paraiba Tourmaline 1.96ct | ACTIVE | $3,023 | 6 |
| `SL-ST2287` | `G-GAR-SPS-TH001-00247` Fanta Orange Spessartite 3.71ct | ACTIVE | $4,478 | 5 |
| `GS-8304` | `P-QUA-CIT-TH002-00001` Yellow Citrine pair 35.31ct | SOLD | $1,059 | 4 |

Also recovered: the three live images for
`T-TOU-TRM-TH002-00009` (Gemstock tourmaline lot, SOLD). The 18 images are
converted to WebP q80 and uploaded to `maihan-gems-public/media/images/`.

Result: **all 8,044 source records now have catalogue rows and media; 0
submissions remain rejected.** The original rejection reasons stay in
`vendor_submissions.payload`; the recovery appends a `recovery` object with
the live source URL, weight, price, availability and evidence label.

Attributes come from the live page only. `SL-PA1687` has no stated origin and
`SL-ST2287` has the stated colour Orange; no origin or colour was invented.

## Vendor logins

Both vendors are ACTIVE and onboarding APPROVED, with real email/password
logins verified through `POST /api/v1/vendor/auth/login`:

| Vendor | Code | Login email | Website |
|---|---|---|---|
| Starlanka | `V-TH-001` | `admin@starlanka.com` | https://www.starlanka.com |
| Gemstock | `V-TH-002` | `admin@gemstock.org` | https://gemstock.org |

Passwords are scrypt-hashed (`scrypt$N$r$p$salt$hash`); plaintext is never
stored, logged or committed. Verification sessions are revoked immediately.

```bash
VENDOR_PASSWORD='...' pnpm --filter @maihan/fresh-api run vendor:login -- \
  --code V-TH-001 --email admin@starlanka.com \
  --website https://www.starlanka.com --apply
```

The current shared password is intentionally simple and should be rotated
before production. Phone and tax details are still pending vendor confirmation;
email, website, contact name and login are usable now.

## Folder rules

```text
tools/vendor-import/
  README.md
  manifests/      generated batch manifests (not committed)
  samples/        tiny redacted samples only
  reports/        generated reports (not committed)
```

- Source feeds and generated manifests belong in `var/imports/{batch}/`, never
  in Git.
- Do not put vendor commercial data, certificates or credentials in this
  directory.
- A second feed adapter reuses the modules under
  `apps/fresh-api/src/import/`; it must not fork the first importer.
- A schema change is a new numbered file in `docs/fresh-schema/` and, when it
  changes a business rule, a new ADR in `docs/adr/`.

## Pre-flight checklist

1. `fresh.gemstones`, `fresh.products`, `fresh.vendor_submissions` and
   `fresh.price_history` are empty (first load).
2. Full `--check` prints `verification=PASS` and `ROLLBACK: no rows written`.
3. The expected counts match the feed profile (vendor split, singles/pairs,
   sets, ready-made, in-stock/sold).
4. A Neon branch snapshot/backup exists.
5. R2/ImageKit credentials are set only in the environment, never in the repo.

## Post-apply checklist

1. Re-run the verification SQL: counts, vendor split, status split, `SOLD`
   quantity `0`, `DRAFT` quantity `1`, no null variety/vendor, unique refs.
2. Sample one Starlanka single, one Starlanka pair, one Gemstock set and one
   ready-made ring; confirm code, vendor ref, price and status.
3. Confirm the three recovered records are APPROVED with a `resulting_ref`,
   a catalogue row and a `recovery` object; 0 submissions remain rejected.
4. Run the media ingest separately; catalogue rows must not wait for media.
5. Activate in-stock items only after review.

## Current profile after recovery

| Measure | Current |
|---|---|
| Source records | 8,044 |
| Catalogue rows | **8,044** |
| Rejected records | **0** (3 at first load, all recovered 2026-12-05) |
| Starlanka rows | 5,303 gemstones |
| Gemstock rows | 2,456 gemstones + 285 products |
| Gemstones | **7,759** (6,895 singles, 864 pairs) |
| Products | 285 (277 sets, 8 ready-made) |
| In stock | 6,386 (6,371 gemstones + 15 products) |
| Sold | 1,658 (1,388 gemstones + 270 products) |
| Fixed / historical / on-request | 5,917 / 1,626 / 501 |
| Set member rows | 774 |
| Assets | 79,293, all on R2, 8.01 GB |
| Primary images | 18,372 — every catalogue item has one |

Media and certificates are **not** written by the first-load CLI. The full
source lists remain in `vendor_submissions.payload`; every catalogue item now
has media in `fresh.assets`, and certificate claims remain in the payload
because the source carries no certificate numbers.
