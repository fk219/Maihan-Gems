# ADR-038 — Catalogue sellability and bulk vendor import increments

- **Status:** Accepted for implementation (2026-11-28), on the owner's direction
  to fix the import blockers before moving the Starlanka/Gemstock inventory into
  the platform. The fresh catalogue core (ADR-035, technical_design/41–43) stays
  authoritative; this ADR records the additive increments needed to sell the
  vendor stock honestly.

- **Context:** The platform is importing **8,044** observed vendor listings
  (Starlanka 5,303; Gemstock 2,741): 6,893 single stones, 864 pairs, 277 sets of
  stones and 8 ready-made rings, including 1,660 sold/out-of-stock pieces that
  must remain visible in a sold archive. The fresh schema was designed around
  house stock and a single-stone composition law, so seven concrete blockers
  appeared:
  1. `cart_items` / `order_items` had no direct loose-gemstone line;
  2. `products` had no `SET` kind and a set has no jewellery type;
  3. `products.status` could not be `SOLD` even though the enum has it;
  4. `gemstone_stones.weight_ct` was NOT NULL, but most supplier pairs publish
     only the total weight;
  5. `certificates.cert_no` was NOT NULL, but many supplier lab reports have no
     number;
  6. the 10-image / 5-video display caps are lower than some supplier galleries;
  7. there was no queryable provenance for bulk-scraped listings.

- **Decision:**
  1. **Loose stones are first-class sellable lines.** `cart_items` gains
     `gemstone_id` and `owner_kind='gemstone'`; `order_items` allows a line with
     only `gemstone_id`. Inventory reservations, payment, cancellation and
     vendor analytics already key on `gemstone_id`, so the existing one-of-one
     guards apply unchanged.
  2. **SET is a product kind.** A set is a lot of stones, not jewellery:
     `products.kind='SET'`, `jewellery_type_id` is NULL, `set_weight_ct` and
     `set_pieces` carry the published total, and `product_set_members` stores
     per-member dimensions and an optional per-stone weight. A member row is
     allowed to be dimension-only rather than inventing a weight.
  3. **Products use the full catalogue status enum** (`DRAFT`, `ACTIVE`,
     `RESERVED`, `SOLD`, `ARCHIVED`). Paid ready-made pieces and sets move to
     `SOLD` when stock reaches zero; cancellation restores the status recorded
     on the product reservation.
  4. **Pair weights stay honest.** `gemstones.weight_ct` is the published total.
     `gemstone_stones` rows carry per-piece weights only when the supplier
     published them; `weight_ct` is nullable and its CHECK rejects zero/negative
     values. No per-stone weight is derived by division.
  5. **Certificates may be document-only.** `certificates.cert_no` is nullable,
     and a row must carry either a number or a private document URL. Public
     exposure still requires `verified='VERIFIED'`.
  6. **Display caps stay, source media is not lost.** The owner-approved
     ≤10 images / ≤5 videos+GIFs / ≤2 3D models per catalogue item remains. The
     importer selects the display subset for `fresh.assets`; the complete source
     media list stays in the listing's `vendor_submissions.payload` JSONB.
  7. **Provenance lives in the vendor ledger, not the catalogue.** Bulk imports
     use the existing `fresh.vendor_submissions` row per listing (raw payload,
     `vendor_ref`, `source_url`, `source_snapshot_path`, `source_sha256`,
     `import_batch`, `resulting_ref`). No staging schema, no evidence columns on
     `gemstones`/`products`, and no second source of truth. This is the
     ADR-035 "zero provenance in catalogue tables" rule applied to bulk data.
  8. **Taxonomy is canonical plus aliases.** `gemstone_variety_aliases` maps feed
     trade names (Blue Spinel, Paraiba, Ethiopian Opal, …) onto the canonical
     variety registry. Two genuine varieties absent from the 86-row registry are
     added: Opal (`OPL`) and Prehnite (`PRE`).
  9. **Set codes extend doc 42.** A set of stones mints
     `T-{FAM}-{VAR}-{CCVV}-{NNNNN}`; the existing `G-`, `P-`, `S-`, `J-` and
     `V-` formats are unchanged.
  10. **Shared dev database compatibility.** The Neon `maihan_dev` database also
      hosts the legacy 88-table `public` schema, and `pg_trgm` is installed in
      `public`. The fresh schema therefore uses `public.gin_trgm_ops` for its
      trigram indexes and `public.similarity` for fuzzy search, instead of
      moving the extension into `fresh` and risking the legacy schema. No
      `public` table is altered.

- **Alternatives considered:**
  - *Treat a set as a `PAIR` or as a `READY_MADE` product.* Rejected: pairs are
    exactly two stones; sets are 3+ and need member rows; a set has no jewellery
    type, so forcing one would be a false attribute.
  - *Add a `SET` jewellery type.* Rejected: jewellery type describes what the
    customer wears, not a loose-stone lot.
  - *Make every set a synthetic gemstone.* Rejected: it would put a non-stone
    into the gemstone identity space and break the `SINGLE`/`PAIR` composition
    law.
  - *Divide the pair total by two.* Rejected: fabricated per-stone weights.
  - *Require a certificate number.* Rejected: it would either drop real lab
    documents or invent numbers.
  - *Raise the media caps globally.* Rejected: the caps are an owner-approved
    display rule, and raising them would change every catalogue surface.
  - *Add a new staging/import schema.* Rejected: `vendor_submissions` already is
    the approved supply-side ledger; adding a parallel schema would create two
    provenance systems.

- **Consequences:**
  - The importer can load all 8,042 usable listings without inventing attributes,
    and sold pieces can be stored as `SOLD` with `quantity=0` and shown in a sold
    archive.
  - Storefront queries for products must `LEFT JOIN jewellery_types` because SET
    rows have no type; product detail exposes `set_weight_ct`, `set_pieces` and
    `set_members`.
  - The vendor submission ledger becomes the auditable import record. Re-import
    is keyed on `(vendor_id, vendor_ref)` and is idempotent.
  - The existing 86-variety count becomes 88; the integration test records it.
  - The 12 listings with no variety in the cleaned feed still need a data
    decision at import time; they are not silently assigned a variety by this
    ADR.

- **Evidence:** The blocker list and counts come from the profiled 8,044-record
  dataset (`products_normalized (2).json`) and `stock_bifurcation.xlsx`. Schema
  changes are in `docs/fresh-schema/0021`–`0024`; code changes are in
  `apps/fresh-api/src/{commerce,certificates,storefront,inventory,admin,mint,
  validation,server}.ts`; DB-backed checks are in
  `apps/fresh-api/src/__tests__/sellability.test.ts`.
