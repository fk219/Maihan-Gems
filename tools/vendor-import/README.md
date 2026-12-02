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
3. Confirm the three rejected records exist in `vendor_submissions` with their
   reasons and no catalogue row.
4. Run the media ingest separately; catalogue rows must not wait for media.
5. Activate in-stock items only after review.

## Current first-load profile

| Measure | Expected |
|---|---|
| Source records | 8,044 |
| Importable rows | 8,041 |
| Rejected records | 3 |
| Starlanka rows | 5,301 |
| Gemstock rows | 2,740 |
| Gemstones | 7,756 (6,893 singles, 863 pairs) |
| Products | 285 (277 sets, 8 ready-made) |
| In stock | 6,384 |
| Sold | 1,657 |
| Fixed / historical / on-request | 5,914 / 1,626 / 501 |
| Set member rows | 774 |

Media and certificates are **not** written by the first-load CLI. The full
source lists remain in `vendor_submissions.payload` until the R2/ImageKit ingest
runs.
