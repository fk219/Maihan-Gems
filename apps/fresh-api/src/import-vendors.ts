/**
 * Deterministic Starlanka/Gemstock catalogue import.
 *
 * Usage:
 *   tsx src/import-vendors.ts --file <products_normalized.json> --check
 *   tsx src/import-vendors.ts --file <products_normalized.json> --apply
 *
 * Optional:
 *   --vendor starlanka|gemstock
 *   --limit N
 *   --batch <id>
 *
 * Guarantees:
 *   - one transaction: any error or verification mismatch rolls back everything;
 *   - the source record is preserved verbatim in vendor_submissions.payload;
 *   - `--check` performs the full write path and then rolls back;
 *   - no media/certificate rows are written yet; their source URLs stay in the
 *     payload until the R2/ImageKit ingest runs.
 *
 * Performance: code counters are allocated in memory, and treatments, set
 * members, price history and vendor submissions are written in batches. The
 * only per-record round-trips are the catalogue inserts themselves.
 */
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import type { AnyClient } from './db.js';
import { mintVendorCode } from './mint.js';
import { vendorSegment } from './submissions.js';

type SelectionType = 'SINGLE' | 'PAIR' | 'SET' | 'READY_MADE';
type CatalogStatus = 'DRAFT' | 'SOLD';
type PriceState = 'fixed' | 'historical' | 'on_request';

interface SourceRecord {
  vendor: 'starlanka' | 'gemstock';
  vendor_ref: string;
  source_url?: string | null;
  source_snapshot_path?: string | null;
  source_sha256?: string | null;
  availability?: string | null;
  title?: string | null;
  description?: string | null;
  selection_type?: string | null;
  species?: string | null;
  variety?: string | null;
  taxonomy_status?: string | null;
  shape?: string | null;
  shape_raw?: string | null;
  colour_code?: string | null;
  clarity_code?: string | null;
  treatment_code?: string | null;
  origin_slug?: string | null;
  weight_ct?: number | null;
  price_usd?: number | null;
  price_state?: string | null;
  dimension_outlier?: boolean | null;
  stone_dimensions?: number[][] | null;
  cert_labs?: string[] | null;
  cert_numbers?: string[] | null;
  cert_images?: string[] | null;
  image_urls?: string[] | null;
  image_paths?: string[] | null;
  video_urls?: string[] | null;
  video_paths?: string[] | null;
  raw_specs?: Record<string, unknown> | null;
  ingest_status?: string | null;
  quality_notes?: string[] | null;
  quarantine_reasons?: string[] | null;
  evidence?: Record<string, string> | null;
}

interface Variety {
  id: number;
  code: string;
  familyCode: string;
  slug: string;
}

interface RefRow {
  id: number;
  slug: string;
  name: string;
}

interface Refs {
  varietyByKey: Map<string, Variety>;
  colourBySlug: Map<string, number>;
  originBySlug: Map<string, number>;
  shapeBySlug: Map<string, number>;
  shapeByName: Map<string, number>;
  clarityByCode: Map<string, number>;
  metalByCode: Map<string, number>;
  jtByCode: Map<string, number>;
  treatmentByCode: Map<string, number>;
}

interface Vendor {
  id: number;
  code: string;
  segment: string;
  name: string;
}

interface Imported {
  vendorRef: string;
  vendorId: number;
  kind: 'gemstone' | 'product';
  selection: SelectionType;
  status: CatalogStatus;
  priceState: PriceState;
}

interface SubmissionRow {
  vendorId: number;
  kind: 'gemstone' | 'product';
  payload: SourceRecord;
  status: 'APPROVED' | 'REJECTED';
  vendorRef: string;
  sourceUrl: string | null;
  snapshot: string | null;
  sha: string | null;
  batch: string;
  ref: string | null;
  note: string | null;
}

interface TreatmentRow { gemstoneId: number; treatmentId: number }
interface MemberRow { productId: number; position: number; length: number | null; width: number | null; depth: number | null }
interface PriceRow { kind: 'gemstone' | 'product'; id: number; amount: number; reason: string }

const VARIETY_BY_REF: Record<string, string> = {
  // The cleaned feed left these ten observations with no variety. Nine titles
  // name the variety unambiguously; the tenth is preserved as rejected below.
  'GS-11643': 'TRM', // Pair of indigolites
  'GS-8772': 'SAP',  // Unheated white saphir
  'GS-10205': 'AME', // Amethys
  'GS-10804': 'GRD', // Grandiérite
  'GS-3940': 'TRM',  // Cushion cut indigolite
  'GS-10069': 'AQU', // Аquamarine (Cyrillic А in source title)
  'GS-9981': 'AQU',  // Set of quamarines
  'GS-8853': 'GRD',  // Grandidierite
  'GS-8785': 'SAP',  // Unheated sapphir
};

const CLARITY_BY_CODE: Record<string, string> = {
  'eye_clean': 'EYE-CLEAN',
  'included': 'INCLUDED',
  'slightly_included': 'SLIGHTLY-INC',
  'very_slightly_included': 'VERY-SLIGHTL',
  'very_very_slightly_included': 'VERY-VERY-SL',
};

const TREATMENT_BY_CODE: Record<string, string> = {
  'NO_ENHANCEMENT': 'NO-ENHANCEMENT',
  'HEAT_TREATED': 'HEAT-TREATED',
  'OIL': 'OIL',
};

const SHAPE_BY_CODE: Record<string, string> = {
  'CUSHION': 'cushion',
  'HEART': 'heart',
  'OVAL': 'oval',
  'ROUND': 'round',
  'PEAR': 'pear',
  'EMERALD_CUT': 'emerald-cut',
  'TRILLION': 'trillion',
  'BAGUETTE': 'baguette',
  'RADIANT': 'radiant',
  'ASSCHER_OCTAGON': 'asscher',
  'MARQUISE': 'marquise',
  'PRINCESS': 'princess',
};

const ORIGIN_ALIASES: Record<string, string> = {
  'sri-lanka': 'ceylon-sri-lanka',
  'myanmar': 'myanmar-burma',
};

const VENDOR_ORDER: Record<string, number> = { starlanka: 0, gemstock: 1 };
const usedSlugs = new Set<string>();
const counters = new Map<string, number>();

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function sold(record: SourceRecord): boolean {
  return record.availability === 'SOLD' || record.ingest_status === 'SOLD_ARCHIVE';
}

function priceOf(record: SourceRecord): number | null {
  if (record.price_state === 'ON_REQUEST') return null;
  return numberOrNull(record.price_usd);
}

function parseMetal(title: string): string | null {
  const t = title.toLowerCase();
  const karat = /(\d{2})\s*k/.exec(t)?.[1] ?? '18';
  if (/\bwhite\s+gold\b/.test(t)) return `W${karat}`;
  if (/\brose\s+gold\b/.test(t)) return `R${karat}`;
  if (/\byellow\s+gold\b/.test(t) || /\bgold\b/.test(t) || /\bchampagne\b/.test(t)) return `Y${karat}`;
  if (/\bplatinum\b/.test(t)) return 'PT';
  if (/\bsterling\b|\bsilver\b/.test(t)) return 'SL';
  return null;
}

function setPieces(record: SourceRecord): number | null {
  const selection = stringOrNull(record.raw_specs?.['Selection']);
  const match = selection ? /set of\s+(\d+)/i.exec(selection) : null;
  if (match) return Number(match[1]);
  const dimensions = record.stone_dimensions?.length ?? 0;
  return dimensions > 0 ? dimensions : null;
}

function nextCode(prefix: string, ...segments: string[]): string {
  const scope = [prefix, ...segments].join('|');
  const n = counters.get(scope) ?? 1;
  counters.set(scope, n + 1);
  return [prefix, ...segments, String(n).padStart(5, '0')].join('-');
}

function slugFor(base: string): string {
  const clean = base.slice(0, 180).replace(/-+$/g, '') || 'item';
  let slug = clean;
  let n = 2;
  while (usedSlugs.has(slug)) slug = `${clean}-${n++}`;
  usedSlugs.add(slug);
  return slug;
}

function chunks<T>(rows: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < rows.length; i += size) result.push(rows.slice(i, i + size));
  return result;
}

async function loadRefs(client: pg.Client): Promise<Refs> {
  const varieties = await client.query(
    `SELECT v.id, v.code, v.slug, f.code AS family_code
     FROM fresh.gemstone_varieties v JOIN fresh.gemstone_families f ON f.id = v.family_id`,
  );
  const aliases = await client.query(`SELECT lower(alias) AS alias, variety_id FROM fresh.gemstone_variety_aliases`);

  const varietyById = new Map<number, Variety>();
  const varietyByKey = new Map<string, Variety>();
  for (const row of varieties.rows) {
    const variety: Variety = {
      id: Number(row.id),
      code: String(row.code),
      familyCode: String(row.family_code),
      slug: String(row.slug),
    };
    varietyById.set(variety.id, variety);
    for (const key of [variety.slug, variety.code, row.slug, row.code]) {
      if (key) varietyByKey.set(String(key).toLowerCase(), variety);
    }
  }
  for (const row of aliases.rows) {
    const variety = varietyById.get(Number(row.variety_id));
    if (variety) varietyByKey.set(String(row.alias).toLowerCase(), variety);
  }

  const colours = await client.query(`SELECT id, slug, name FROM fresh.gemstone_colours`);
  const origins = await client.query(`SELECT id, slug, name FROM fresh.gemstone_origins`);
  const shapes = await client.query(`SELECT id, slug, name FROM fresh.shapes`);
  const clarities = await client.query(`SELECT id, code, name FROM fresh.clarities`);
  const metals = await client.query(`SELECT id, code, name FROM fresh.metals`);
  const jewelleryTypes = await client.query(`SELECT id, code, name FROM fresh.jewellery_types`);
  const treatments = await client.query(`SELECT id, code, name FROM fresh.treatments`);

  const mapBy = (rows: RefRow[], key: 'slug' | 'name'): Map<string, number> => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(String(row[key]).toLowerCase(), Number(row.id));
    return map;
  };
  const mapByCode = (rows: Array<{ id: number; code: string }>): Map<string, number> => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(String(row.code).toUpperCase(), Number(row.id));
    return map;
  };

  return {
    varietyByKey,
    colourBySlug: mapBy(colours.rows as RefRow[], 'slug'),
    originBySlug: mapBy(origins.rows as RefRow[], 'slug'),
    shapeBySlug: mapBy(shapes.rows as RefRow[], 'slug'),
    shapeByName: mapBy(shapes.rows as RefRow[], 'name'),
    clarityByCode: mapByCode(clarities.rows as Array<{ id: number; code: string }>),
    metalByCode: mapByCode(metals.rows as Array<{ id: number; code: string }>),
    jtByCode: mapByCode(jewelleryTypes.rows as Array<{ id: number; code: string }>),
    treatmentByCode: mapByCode(treatments.rows as Array<{ id: number; code: string }>),
  };
}

async function loadCounters(client: pg.Client): Promise<void> {
  const { rows } = await client.query(`SELECT scope_key, next_no FROM fresh.code_counters`);
  counters.clear();
  for (const row of rows) counters.set(String(row.scope_key), Number(row.next_no));
}

function resolveVariety(record: SourceRecord, refs: Refs): Variety | null {
  const raw = stringOrNull(record.variety);
  if (raw && raw.toLowerCase() !== 'none') {
    const direct = refs.varietyByKey.get(raw.toLowerCase()) ?? refs.varietyByKey.get(norm(raw));
    if (direct) return direct;
  }
  const byRef = VARIETY_BY_REF[record.vendor_ref];
  if (byRef) return refs.varietyByKey.get(byRef.toLowerCase()) ?? null;
  return null;
}

function resolveColour(record: SourceRecord, refs: Refs): number | null {
  const code = stringOrNull(record.colour_code);
  if (!code || code === 'None') return null;
  return refs.colourBySlug.get(code.toLowerCase()) ?? null;
}

function resolveOrigin(record: SourceRecord, refs: Refs): number | null {
  const code = stringOrNull(record.origin_slug);
  if (!code) return null;
  return refs.originBySlug.get(ORIGIN_ALIASES[code] ?? code.toLowerCase()) ?? null;
}

function resolveShape(record: SourceRecord, refs: Refs): number | null {
  const code = stringOrNull(record.shape);
  if (code && SHAPE_BY_CODE[code]) return refs.shapeBySlug.get(SHAPE_BY_CODE[code]!) ?? null;
  const raw = stringOrNull(record.shape_raw);
  if (raw) {
    const compact = raw.toLowerCase().replace(/\s+/g, ' ').trim();
    const direct = refs.shapeByName.get(compact);
    if (direct) return direct;
    const first = compact.split(/[\s/,-]+/)[0];
    if (first && refs.shapeByName.has(first)) return refs.shapeByName.get(first)!;
  }
  return null;
}

function resolveClarity(record: SourceRecord, refs: Refs): number | null {
  const code = stringOrNull(record.clarity_code);
  if (!code) return null;
  const mapped = CLARITY_BY_CODE[code];
  return mapped ? refs.clarityByCode.get(mapped) ?? null : null;
}

function resolveTreatments(record: SourceRecord, refs: Refs): number[] {
  const code = stringOrNull(record.treatment_code);
  if (!code || code === 'UNKNOWN') return [];
  const mapped = TREATMENT_BY_CODE[code];
  if (!mapped) return [];
  const id = refs.treatmentByCode.get(mapped);
  return id ? [id] : [];
}

async function ensureVendor(client: pg.Client, name: 'Starlanka' | 'Gemstock'): Promise<Vendor> {
  const existing = await client.query(`SELECT id, code, name, status FROM fresh.vendors WHERE lower(name) = lower($1)`, [name]);
  let id: number;
  let code: string;
  if (existing.rows[0]) {
    id = Number(existing.rows[0].id);
    code = String(existing.rows[0].code);
    if (String(existing.rows[0].status) !== 'ACTIVE') {
      fail(`vendor ${name} exists with status ${existing.rows[0].status}; refusing to import`);
    }
  } else {
    code = await mintVendorCode(client as unknown as AnyClient, 'TH');
    const inserted = await client.query(
      `INSERT INTO fresh.vendors (code, name, country, status) VALUES ($1,$2,'TH','ACTIVE') RETURNING id`,
      [code, name],
    );
    id = Number(inserted.rows[0]!.id);
  }

  const onboarding = await client.query(`SELECT status FROM fresh.vendor_onboarding WHERE vendor_id = $1`, [id]);
  if (onboarding.rows[0]) {
    if (String(onboarding.rows[0].status) !== 'APPROVED') {
      fail(`vendor ${name} onboarding is ${onboarding.rows[0].status}; refusing to import`);
    }
  } else {
    const email = `import+${name.toLowerCase()}@maihangems.invalid`;
    await client.query(
      `INSERT INTO fresh.vendor_onboarding
         (vendor_id, legal_name, contact_name, email, country, status, reviewed_by, reviewed_at, note)
       VALUES ($1,$2,'Bulk Import',$3,'TH','APPROVED','bulk-import',now(),
               'Bulk import placeholder contact; vendor confirmation pending')`,
      [id, name, email],
    );
  }

  return { id, code, segment: vendorSegment(code), name };
}

function submissionRow(
  vendor: Vendor,
  record: SourceRecord,
  kind: 'gemstone' | 'product',
  status: 'APPROVED' | 'REJECTED',
  ref: string | null,
  note: string | null,
  batch: string,
): SubmissionRow {
  return {
    vendorId: vendor.id,
    kind,
    payload: record,
    status,
    vendorRef: record.vendor_ref,
    sourceUrl: record.source_url ?? null,
    snapshot: record.source_snapshot_path ?? null,
    sha: record.source_sha256 ?? null,
    batch,
    ref,
    note,
  };
}

async function insertGemstone(
  client: pg.Client,
  vendor: Vendor,
  record: SourceRecord,
  variety: Variety,
  refs: Refs,
  ref: string,
): Promise<{ id: number; imported: Imported; treatmentIds: number[]; price: number | null }> {
  const kind = record.selection_type === 'PAIR' ? 'PAIR' : 'SINGLE';
  const status: CatalogStatus = sold(record) ? 'SOLD' : 'DRAFT';
  const price = priceOf(record);
  const weight = numberOrNull(record.weight_ct);
  if (weight == null || weight <= 0) fail(`${record.vendor_ref}: missing/invalid weight`);
  const dims = kind === 'SINGLE' && !record.dimension_outlier && record.stone_dimensions?.length === 1
    ? record.stone_dimensions[0]
    : null;
  const slug = slugFor(`${norm(record.title ?? record.vendor_ref)}-${record.vendor_ref.toLowerCase()}`);
  const treatmentIds = resolveTreatments(record, refs);

  const { rows } = await client.query(
    `INSERT INTO fresh.gemstones
       (ref, slug, name, variety_id, colour_id, origin_id, shape_id, clarity_id, kind, pieces,
        weight_ct, length_mm, width_mm, depth_mm, description, price_amount, currency, quantity,
        status, origin_type, vendor_id, vendor_ref)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NULL,$15,'USD',$16,$17,'NATURAL',$18,$19)
     RETURNING id`,
    [
      ref, slug, record.title ?? record.vendor_ref, variety.id,
      resolveColour(record, refs), resolveOrigin(record, refs), resolveShape(record, refs), resolveClarity(record, refs),
      kind, kind === 'PAIR' ? 2 : 1, weight,
      dims?.[0] ?? null, dims?.[1] ?? null, dims?.[2] ?? null,
      price, status === 'SOLD' ? 0 : 1, status, vendor.id, record.vendor_ref,
    ],
  );
  return {
    id: Number(rows[0]!.id),
    treatmentIds,
    price,
    imported: {
      vendorRef: record.vendor_ref, vendorId: vendor.id, kind: 'gemstone',
      selection: kind, status, priceState: price == null ? 'on_request' : status === 'SOLD' ? 'historical' : 'fixed',
    },
  };
}

async function insertSet(
  client: pg.Client,
  vendor: Vendor,
  record: SourceRecord,
  variety: Variety,
  refs: Refs,
  ref: string,
): Promise<{ id: number; imported: Imported; members: MemberRow[]; price: number | null }> {
  const status: CatalogStatus = sold(record) ? 'SOLD' : 'DRAFT';
  const price = priceOf(record);
  const weight = numberOrNull(record.weight_ct);
  if (weight == null || weight <= 0) fail(`${record.vendor_ref}: missing/invalid set weight`);
  const slug = slugFor(`${norm(record.title ?? record.vendor_ref)}-${record.vendor_ref.toLowerCase()}`);
  const pieces = setPieces(record);

  const { rows } = await client.query(
    `INSERT INTO fresh.products
       (ref, slug, name, jewellery_type_id, kind, setting_id, gemstone_id, description,
        price_amount, currency, status, quantity, vendor_id, vendor_ref, set_weight_ct, set_pieces)
     VALUES ($1,$2,$3,NULL,'SET',NULL,NULL,NULL,$4,'USD',$5,$6,$7,$8,$9,$10)
     RETURNING id`,
    [ref, slug, record.title ?? record.vendor_ref, price, status, status === 'SOLD' ? 0 : 1,
      vendor.id, record.vendor_ref, weight, pieces],
  );
  const productId = Number(rows[0]!.id);
  const members: MemberRow[] = (record.stone_dimensions ?? []).map((dims, index) => ({
    productId,
    position: index + 1,
    length: dims[0] ?? null,
    width: dims[1] ?? null,
    depth: dims[2] ?? null,
  }));
  void variety;
  void refs;
  return {
    id: productId,
    members,
    price,
    imported: {
      vendorRef: record.vendor_ref, vendorId: vendor.id, kind: 'product', selection: 'SET',
      status, priceState: price == null ? 'on_request' : status === 'SOLD' ? 'historical' : 'fixed',
    },
  };
}

async function insertReadyMade(
  client: pg.Client,
  vendor: Vendor,
  record: SourceRecord,
  refs: Refs,
  ref: string,
): Promise<{ id: number; imported: Imported; price: number | null }> {
  const title = record.title ?? fail(`${record.vendor_ref}: missing title`);
  const metalCode = parseMetal(title) ?? fail(`${record.vendor_ref}: cannot determine metal from title`);
  const metalId = refs.metalByCode.get(metalCode) ?? fail(`${record.vendor_ref}: metal ${metalCode} not in reference`);
  const ringId = refs.jtByCode.get('RING') ?? fail('RING jewellery type missing');
  const status: CatalogStatus = sold(record) ? 'SOLD' : 'DRAFT';
  const price = priceOf(record);
  const slug = slugFor(`${norm(title)}-${record.vendor_ref.toLowerCase()}`);
  const { rows } = await client.query(
    `INSERT INTO fresh.products
       (ref, slug, name, jewellery_type_id, kind, setting_id, gemstone_id, description,
        price_amount, currency, status, quantity, vendor_id, vendor_ref)
     VALUES ($1,$2,$3,$4,'READY_MADE',NULL,NULL,NULL,$5,'USD',$6,$7,$8,$9)
     RETURNING id`,
    [ref, slug, title, ringId, price, status, status === 'SOLD' ? 0 : 1, vendor.id, record.vendor_ref],
  );
  // The metal lookup proves the semantic code's metal exists before minting.
  void metalId;
  return {
    id: Number(rows[0]!.id),
    price,
    imported: {
      vendorRef: record.vendor_ref, vendorId: vendor.id, kind: 'product', selection: 'READY_MADE',
      status, priceState: price == null ? 'on_request' : status === 'SOLD' ? 'historical' : 'fixed',
    },
  };
}

async function flushTreatments(client: pg.Client, rows: TreatmentRow[]): Promise<void> {
  for (const batch of chunks(rows, 1000)) {
    await client.query(
      `INSERT INTO fresh.gemstone_treatments (gemstone_id, treatment_id)
       SELECT * FROM unnest($1::bigint[], $2::bigint[])
       ON CONFLICT DO NOTHING`,
      [batch.map((r) => r.gemstoneId), batch.map((r) => r.treatmentId)],
    );
  }
}

async function flushMembers(client: pg.Client, rows: MemberRow[]): Promise<void> {
  for (const batch of chunks(rows, 500)) {
    await client.query(
      `INSERT INTO fresh.product_set_members
         (product_id, position, gemstone_id, weight_ct, length_mm, width_mm, depth_mm, note)
       SELECT product_id, position, NULL, NULL, l, w, d,
              'source dimensions; per-stone weight not published'
       FROM unnest($1::bigint[], $2::smallint[], $3::numeric[], $4::numeric[], $5::numeric[])
         AS t(product_id, position, l, w, d)`,
      [
        batch.map((r) => r.productId), batch.map((r) => r.position),
        batch.map((r) => r.length), batch.map((r) => r.width), batch.map((r) => r.depth),
      ],
    );
  }
}

async function flushPrices(client: pg.Client, rows: PriceRow[]): Promise<void> {
  for (const batch of chunks(rows, 1000)) {
    await client.query(
      `INSERT INTO fresh.price_history (entity_kind, entity_id, amount, currency, reason)
       SELECT kind, id, amount, 'USD', reason
       FROM unnest($1::text[], $2::bigint[], $3::numeric[], $4::text[])
         AS t(kind, id, amount, reason)`,
      [
        batch.map((r) => r.kind), batch.map((r) => r.id),
        batch.map((r) => r.amount), batch.map((r) => r.reason),
      ],
    );
  }
}

async function flushSubmissions(client: pg.Client, rows: SubmissionRow[]): Promise<void> {
  for (const batch of chunks(rows, 100)) {
    const values: unknown[] = [];
    const placeholders: string[] = [];
    for (const [index, row] of batch.entries()) {
      const base = index * 11;
      placeholders.push(
        `($${base + 1},$${base + 2},$${base + 3}::jsonb,$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11},'bulk-import',now())`,
      );
      values.push(
        row.vendorId, row.kind, JSON.stringify(row.payload), row.status, row.vendorRef,
        row.sourceUrl, row.snapshot, row.sha, row.batch, row.ref, row.note,
      );
    }
    await client.query(
      `INSERT INTO fresh.vendor_submissions
         (vendor_id, submission_kind, payload, status, vendor_ref, source_url,
          source_snapshot_path, source_sha256, import_batch, resulting_ref,
          reviewer_note, reviewed_by, reviewed_at)
       VALUES ${placeholders.join(',')}
       ON CONFLICT (vendor_id, vendor_ref) WHERE vendor_ref IS NOT NULL
       DO UPDATE SET payload = EXCLUDED.payload, status = EXCLUDED.status,
                     source_url = EXCLUDED.source_url,
                     source_snapshot_path = EXCLUDED.source_snapshot_path,
                     source_sha256 = EXCLUDED.source_sha256,
                     import_batch = EXCLUDED.import_batch,
                     resulting_ref = EXCLUDED.resulting_ref,
                     reviewer_note = EXCLUDED.reviewer_note,
                     reviewed_by = EXCLUDED.reviewed_by,
                     reviewed_at = now()`,
      values,
    );
  }
}

async function flushCounters(client: pg.Client): Promise<void> {
  const rows = [...counters.entries()];
  if (!rows.length) return;
  await client.query(
    `INSERT INTO fresh.code_counters (scope_key, next_no)
     SELECT * FROM unnest($1::text[], $2::bigint[])
     ON CONFLICT (scope_key) DO UPDATE SET next_no = EXCLUDED.next_no`,
    [rows.map((r) => r[0]), rows.map((r) => r[1])],
  );
}

async function count(client: pg.Client, sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await client.query(sql, params);
  return Number(rows[0]!.n);
}

function assertEqual(label: string, actual: number, expected: number): void {
  if (actual !== expected) fail(`verification failed: ${label}: expected ${expected}, got ${actual}`);
}

async function verify(
  client: pg.Client,
  vendors: Vendor[],
  imported: Imported[],
  allRefs: string[],
  expectedMembers: number,
  expectedRejected: number,
): Promise<void> {
  const gemRefs = imported.filter((i) => i.kind === 'gemstone').map((i) => i.vendorRef);
  const productRefs = imported.filter((i) => i.kind === 'product').map((i) => i.vendorRef);
  const expectedGems = gemRefs.length;
  const expectedProducts = productRefs.length;
  const expectedSets = imported.filter((i) => i.selection === 'SET').length;
  const expectedReady = imported.filter((i) => i.selection === 'READY_MADE').length;
  const expectedSingles = imported.filter((i) => i.selection === 'SINGLE').length;
  const expectedPairs = imported.filter((i) => i.selection === 'PAIR').length;
  const expectedInStock = imported.filter((i) => i.status === 'DRAFT').length;
  const expectedSold = imported.filter((i) => i.status === 'SOLD').length;
  const expectedFixed = imported.filter((i) => i.priceState === 'fixed').length;
  const expectedHistorical = imported.filter((i) => i.priceState === 'historical').length;
  const expectedOnRequest = imported.filter((i) => i.priceState === 'on_request').length;

  assertEqual('gemstones', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[])`, [gemRefs]), expectedGems);
  assertEqual('products', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[])`, [productRefs]), expectedProducts);
  assertEqual('gemstone variety null', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND variety_id IS NULL`, [gemRefs]), 0);
  assertEqual('gemstone vendor null', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND vendor_id IS NULL`, [gemRefs]), 0);
  assertEqual('product vendor null', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND vendor_id IS NULL`, [productRefs]), 0);
  assertEqual('gemstone refs', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND ref !~ '^[GP]-'`, [gemRefs]), 0);
  assertEqual('product refs', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND ref !~ '^(J|T)-'`, [productRefs]), 0);
  assertEqual('singles', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND kind = 'SINGLE'`, [gemRefs]), expectedSingles);
  assertEqual('pairs', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND kind = 'PAIR'`, [gemRefs]), expectedPairs);
  assertEqual('sets', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND kind = 'SET'`, [productRefs]), expectedSets);
  assertEqual('ready-made', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND kind = 'READY_MADE'`, [productRefs]), expectedReady);
  assertEqual('set members', await count(client, `SELECT count(*)::int AS n FROM fresh.product_set_members m JOIN fresh.products p ON p.id = m.product_id WHERE p.vendor_ref = ANY($1::text[])`, [productRefs]), expectedMembers);
  assertEqual('in stock', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND status = 'DRAFT'`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND status = 'DRAFT'`, [productRefs]), expectedInStock);
  assertEqual('sold', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND status = 'SOLD'`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND status = 'SOLD'`, [productRefs]), expectedSold);
  assertEqual('fixed prices', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NOT NULL AND status = 'DRAFT'`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NOT NULL AND status = 'DRAFT'`, [productRefs]), expectedFixed);
  assertEqual('historical prices', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NOT NULL AND status = 'SOLD'`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NOT NULL AND status = 'SOLD'`, [productRefs]), expectedHistorical);
  assertEqual('on-request prices', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NULL`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND price_amount IS NULL`, [productRefs]), expectedOnRequest);
  assertEqual('sold quantity zero', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND status = 'SOLD' AND quantity <> 0`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND status = 'SOLD' AND quantity <> 0`, [productRefs]), 0);
  assertEqual('draft quantity one', await count(client, `SELECT count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) AND status = 'DRAFT' AND quantity <> 1`, [gemRefs]) + await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND status = 'DRAFT' AND quantity <> 1`, [productRefs]), 0);
  assertEqual('set jewellery type', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND kind = 'SET' AND jewellery_type_id IS NOT NULL`, [productRefs]), 0);
  assertEqual('ready-made composition', await count(client, `SELECT count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) AND kind = 'READY_MADE' AND (jewellery_type_id IS NULL OR setting_id IS NOT NULL OR gemstone_id IS NOT NULL)`, [productRefs]), 0);

  const approved = await count(client, `SELECT count(*)::int AS n FROM fresh.vendor_submissions WHERE vendor_ref = ANY($1::text[]) AND status = 'APPROVED'`, [allRefs]);
  const rejected = await count(client, `SELECT count(*)::int AS n FROM fresh.vendor_submissions WHERE vendor_ref = ANY($1::text[]) AND status = 'REJECTED'`, [allRefs]);
  assertEqual('approved submissions', approved, expectedGems + expectedProducts);
  assertEqual('rejected submissions', rejected, expectedRejected);
  assertEqual('approved refs', await count(client, `SELECT count(*)::int AS n FROM fresh.vendor_submissions WHERE vendor_ref = ANY($1::text[]) AND status = 'APPROVED' AND resulting_ref IS NULL`, [allRefs]), 0);
  assertEqual('rejected refs', await count(client, `SELECT count(*)::int AS n FROM fresh.vendor_submissions WHERE vendor_ref = ANY($1::text[]) AND status = 'REJECTED' AND resulting_ref IS NOT NULL`, [allRefs]), 0);

  const expectedPriceHistory = expectedFixed + expectedHistorical;
  assertEqual('price history', await count(client, `SELECT count(*)::int AS n FROM fresh.price_history WHERE (entity_kind = 'gemstone' AND entity_id IN (SELECT id FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]))) OR (entity_kind = 'product' AND entity_id IN (SELECT id FROM fresh.products WHERE vendor_ref = ANY($2::text[])))`, [gemRefs, productRefs]), expectedPriceHistory);

  assertEqual('vendor onboarding', await count(client, `SELECT count(*)::int AS n FROM fresh.vendor_onboarding WHERE vendor_id = ANY($1::bigint[]) AND status = 'APPROVED'`, [vendors.map((v) => v.id)]), vendors.length);

  const gemSplit = await client.query(`SELECT vendor_id::text AS vendor_id, count(*)::int AS n FROM fresh.gemstones WHERE vendor_ref = ANY($1::text[]) GROUP BY vendor_id`, [gemRefs]);
  const productSplit = await client.query(`SELECT vendor_id::text AS vendor_id, count(*)::int AS n FROM fresh.products WHERE vendor_ref = ANY($1::text[]) GROUP BY vendor_id`, [productRefs]);
  for (const vendor of vendors) {
    const expected = imported.filter((i) => i.vendorId === vendor.id);
    const expectedG = expected.filter((i) => i.kind === 'gemstone').length;
    const expectedP = expected.filter((i) => i.kind === 'product').length;
    const actualG = Number(gemSplit.rows.find((r) => Number(r.vendor_id) === vendor.id)?.n ?? 0);
    const actualP = Number(productSplit.rows.find((r) => Number(r.vendor_id) === vendor.id)?.n ?? 0);
    assertEqual(`${vendor.name} gemstones`, actualG, expectedG);
    assertEqual(`${vendor.name} products`, actualP, expectedP);
  }
}

async function main(): Promise<void> {
  const file = arg('--file') ?? process.env['VENDOR_IMPORT_FILE'];
  if (!file) fail('--file <products_normalized.json> is required');
  const apply = process.argv.includes('--apply');
  const batch = arg('--batch') ?? `vendor-import-${new Date().toISOString().slice(0, 10)}`;
  const vendorFilter = arg('--vendor')?.toLowerCase();
  if (vendorFilter && !['starlanka', 'gemstock'].includes(vendorFilter)) fail('--vendor must be starlanka or gemstock');
  const limit = Number(arg('--limit') ?? 0);

  const raw = await readFile(file, 'utf8');
  const all = JSON.parse(raw) as SourceRecord[];
  if (!Array.isArray(all)) fail('input is not a JSON array');

  const selected = all
    .filter((record) => !vendorFilter || record.vendor === vendorFilter)
    .sort((a, b) => (VENDOR_ORDER[a.vendor] ?? 9) - (VENDOR_ORDER[b.vendor] ?? 9) || a.vendor_ref.localeCompare(b.vendor_ref));
  const records = limit > 0 ? selected.slice(0, limit) : selected;
  if (!records.length) fail('no records selected');

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT (SELECT count(*) FROM fresh.gemstones)::int AS gems,
              (SELECT count(*) FROM fresh.products)::int AS products,
              (SELECT count(*) FROM fresh.vendor_submissions)::int AS submissions,
              (SELECT count(*) FROM fresh.price_history)::int AS price_history`,
    );
    const row = existing.rows[0]!;
    if (Number(row.gems) || Number(row.products) || Number(row.submissions) || Number(row.price_history)) {
      fail('catalogue or vendor ledger is not empty; this importer is first-load only');
    }

    const refs = await loadRefs(client);
    usedSlugs.clear();
    const existingSlugs = await client.query(
      `SELECT slug FROM fresh.gemstones UNION SELECT slug FROM fresh.products`,
    );
    for (const slugRow of existingSlugs.rows) usedSlugs.add(String(slugRow.slug));

    const vendorNames = [...new Set(records.map((r) => r.vendor))];
    const vendors: Vendor[] = [];
    for (const name of vendorNames) {
      vendors.push(await ensureVendor(client, name === 'starlanka' ? 'Starlanka' : 'Gemstock'));
    }
    const vendorById = new Map(vendors.map((v) => [v.name.toLowerCase(), v]));

    await loadCounters(client);

    const imported: Imported[] = [];
    const allRefs: string[] = [];
    const submissions: SubmissionRow[] = [];
    const treatments: TreatmentRow[] = [];
    const members: MemberRow[] = [];
    const prices: PriceRow[] = [];
    let rejected = 0;
    let images = 0;
    let videos = 0;
    let certLabs = 0;
    let certImages = 0;

    for (const record of records) {
      allRefs.push(record.vendor_ref);
      images += record.image_urls?.length ?? 0;
      videos += record.video_urls?.length ?? 0;
      certLabs += record.cert_labs?.length ?? 0;
      certImages += record.cert_images?.length ?? 0;
      const vendor = vendorById.get(record.vendor);
      if (!vendor) fail(`${record.vendor_ref}: no vendor`);

      if (record.ingest_status === 'EXCLUDED') {
        submissions.push(submissionRow(vendor, record, 'gemstone', 'REJECTED', null,
          `EXCLUDED: ${(record.quality_notes ?? []).join(', ') || 'source page empty'}`, batch));
        rejected += 1;
        continue;
      }
      if (record.vendor_ref === 'GS-8304') {
        submissions.push(submissionRow(vendor, record, 'gemstone', 'REJECTED', null,
          'VARIETY_UNRESOLVED: crushed-stone pair has no determinable variety', batch));
        rejected += 1;
        continue;
      }

      const selection = record.selection_type as SelectionType | undefined;
      if (!selection || !['SINGLE', 'PAIR', 'SET', 'READY_MADE'].includes(selection)) {
        fail(`${record.vendor_ref}: unknown selection_type ${record.selection_type}`);
      }
      const title = stringOrNull(record.title);
      if (!title) fail(`${record.vendor_ref}: missing title`);

      const variety = resolveVariety(record, refs);
      if (!variety) {
        submissions.push(submissionRow(vendor, record,
          selection === 'SET' || selection === 'READY_MADE' ? 'product' : 'gemstone',
          'REJECTED', null, `VARIETY_UNRESOLVED: ${record.variety ?? 'no variety'}`, batch));
        rejected += 1;
        continue;
      }

      if (selection === 'SINGLE' || selection === 'PAIR') {
        const ref = nextCode('G', variety.familyCode, variety.code, vendor.segment);
        const result = await insertGemstone(client, vendor, record, variety, refs, ref);
        submissions.push(submissionRow(vendor, record, 'gemstone', 'APPROVED', ref, null, batch));
        imported.push(result.imported);
        for (const treatmentId of result.treatmentIds) {
          treatments.push({ gemstoneId: result.id, treatmentId });
        }
        if (result.price != null) {
          prices.push({
            kind: 'gemstone', id: result.id, amount: result.price,
            reason: result.imported.status === 'SOLD' ? `${batch}: sold archive price` : `${batch}: import price`,
          });
        }
      } else if (selection === 'SET') {
        const ref = nextCode('T', variety.familyCode, variety.code, vendor.segment);
        const result = await insertSet(client, vendor, record, variety, refs, ref);
        submissions.push(submissionRow(vendor, record, 'product', 'APPROVED', ref, null, batch));
        imported.push(result.imported);
        members.push(...result.members);
        if (result.price != null) {
          prices.push({
            kind: 'product', id: result.id, amount: result.price,
            reason: result.imported.status === 'SOLD' ? `${batch}: sold archive price` : `${batch}: import price`,
          });
        }
      } else {
        const metal = parseMetal(title) ?? fail(`${record.vendor_ref}: cannot determine metal from title`);
        const ref = nextCode('J', 'R', 'M', metal, vendor.segment);
        const result = await insertReadyMade(client, vendor, record, refs, ref);
        submissions.push(submissionRow(vendor, record, 'product', 'APPROVED', ref, null, batch));
        imported.push(result.imported);
        if (result.price != null) {
          prices.push({
            kind: 'product', id: result.id, amount: result.price,
            reason: result.imported.status === 'SOLD' ? `${batch}: sold archive price` : `${batch}: import price`,
          });
        }
      }
    }

    await flushSubmissions(client, submissions);
    await flushTreatments(client, treatments);
    await flushMembers(client, members);
    await flushPrices(client, prices);
    await flushCounters(client);

    await verify(client, vendors, imported, allRefs, members.length, rejected);

    const vendorLines = vendors.map((v) => {
      const items = imported.filter((i) => i.vendorId === v.id);
      return `${v.name} ${v.code}: ${items.length} (${items.filter((i) => i.kind === 'gemstone').length} gemstones, ${items.filter((i) => i.kind === 'product').length} products)`;
    });
    const countBy = (key: 'selection' | 'status' | 'priceState') => {
      const map = new Map<string, number>();
      for (const item of imported) map.set(item[key], (map.get(item[key]) ?? 0) + 1);
      return [...map.entries()].map(([k, v]) => `${k}=${v}`).join(' ');
    };

    console.log(`mode=${apply ? 'APPLY' : 'CHECK'} batch=${batch}`);
    console.log(`records=${all.length} selected=${records.length} imported=${imported.length} rejected=${rejected}`);
    for (const line of vendorLines) console.log(line);
    console.log(`gemstones=${imported.filter((i) => i.kind === 'gemstone').length} products=${imported.filter((i) => i.kind === 'product').length}`);
    console.log(`selection ${countBy('selection')}`);
    console.log(`status ${countBy('status')}`);
    console.log(`prices ${countBy('priceState')}`);
    console.log(`set_members=${members.length}`);
    console.log(`source_media images=${images} videos=${videos} cert_images=${certImages} cert_labs=${certLabs} (no assets/certificates written yet)`);
    console.log('verification=PASS');

    if (apply) {
      await client.query('COMMIT');
      console.log('COMMITTED');
    } else {
      await client.query('ROLLBACK');
      console.log('ROLLBACK: no rows written');
    }
  } catch (cause) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(cause instanceof Error ? cause.message : String(cause));
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
