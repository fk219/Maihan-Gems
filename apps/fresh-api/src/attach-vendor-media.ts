/**
 * Attach the vendor's source media to the imported catalogue.
 *
 * The catalogue rows already exist. This tool reads the preserved
 * vendor_submissions.payload media arrays and writes the display subset into
 * fresh.assets:
 *   - up to 10 images per item (first = PRIMARY, rest = GALLERY)
 *   - up to 5 videos per item (role VIDEO)
 *
 * The URLs are the vendor CDN URLs for the interim. The later R2/ImageKit
 * ingest will replace them; no catalogue row changes.
 *
 * Usage:
 *   tsx src/attach-vendor-media.ts --check
 *   tsx src/attach-vendor-media.ts --apply
 * Optional: --vendor starlanka|gemstock --limit N
 */
import pg from 'pg';

type OwnerKind = 'gemstone' | 'product';
type AssetRole = 'PRIMARY' | 'GALLERY' | 'VIDEO';
type AssetKind = 'IMAGE' | 'VIDEO';

interface MediaRecord {
  vendor_id: number;
  vendor_ref: string;
  image_urls: unknown;
  video_urls: unknown;
  gemstone_id: number | null;
  gemstone_name: string | null;
  product_id: number | null;
  product_name: string | null;
}

interface AssetRow {
  ownerKind: OwnerKind;
  ownerId: number;
  role: AssetRole;
  kind: AssetKind;
  url: string;
  position: number;
  alt: string;
}

const VENDOR_ORDER: Record<string, number> = { starlanka: 0, gemstock: 1 };

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

function asUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && /^https:\/\//i.test(v));
}

/** Group size variants of the same image while preserving the vendor's order. */
function selectImages(urls: string[]): string[] {
  const groups = new Map<string, { url: string; score: number }>();
  for (const raw of urls) {
    const clean = raw.split('?')[0]!;
    const key = clean
      .replace(/(\d+)\.(?:2048|1024|750|400|2048x0|750x0)\.(jpe?g|png|webp)$/i, '$1.$2')
      .toLowerCase();
    const score = /\.2048\./i.test(clean)
      ? 5
      : /\.1024\./i.test(clean)
        ? 4
        : /\.750(?:x0)?\./i.test(clean)
          ? 3
          : /\.400\./i.test(clean)
            ? 2
            : 6;
    const previous = groups.get(key);
    if (!previous) groups.set(key, { url: raw, score });
    else if (score > previous.score) groups.set(key, { url: raw, score });
  }
  return [...groups.values()].slice(0, 10).map((entry) => entry.url);
}

function selectVideos(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const key = raw.split('?')[0]!.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(raw);
    if (out.length >= 5) break;
  }
  return out;
}

function chunks<T>(rows: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < rows.length; i += size) result.push(rows.slice(i, i + size));
  return result;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const vendorFilter = arg('--vendor')?.toLowerCase();
  if (vendorFilter && !['starlanka', 'gemstock'].includes(vendorFilter)) fail('--vendor must be starlanka or gemstock');
  const limit = Number(arg('--limit') ?? 0);

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(`SELECT count(*)::int AS n FROM fresh.assets`);
    if (Number(existing.rows[0]!.n)) fail('fresh.assets is not empty; this media attach is first-load only');

    const { rows } = await client.query(
      `SELECT s.vendor_id, s.vendor_ref,
              s.payload->'image_urls' AS image_urls,
              s.payload->'video_urls' AS video_urls,
              g.id AS gemstone_id, g.name AS gemstone_name,
              p.id AS product_id, p.name AS product_name
       FROM fresh.vendor_submissions s
       LEFT JOIN fresh.gemstones g ON g.vendor_id = s.vendor_id AND g.vendor_ref = s.vendor_ref
       LEFT JOIN fresh.products p ON p.vendor_id = s.vendor_id AND p.vendor_ref = s.vendor_ref
       WHERE s.status = 'APPROVED'
       ORDER BY s.vendor_id, s.vendor_ref`,
    );

    const records = (rows as MediaRecord[])
      .filter((record) => {
        if (!vendorFilter) return true;
        return record.vendor_ref.startsWith(vendorFilter === 'starlanka' ? 'SL-' : 'GS-');
      })
      .sort((a, b) => (VENDOR_ORDER[a.vendor_ref.startsWith('SL-') ? 'starlanka' : 'gemstock'] ?? 9)
        - (VENDOR_ORDER[b.vendor_ref.startsWith('SL-') ? 'starlanka' : 'gemstock'] ?? 9)
        || a.vendor_ref.localeCompare(b.vendor_ref));
    const selected = limit > 0 ? records.slice(0, limit) : records;
    if (!selected.length) fail('no approved records selected');

    const assets: AssetRow[] = [];
    let itemsWithMedia = 0;
    let itemsWithoutMedia = 0;
    let sourceImages = 0;
    let sourceVideos = 0;

    for (const record of selected) {
      const isGemstone = record.gemstone_id != null;
      const isProduct = record.product_id != null;
      if (isGemstone && isProduct) fail(`${record.vendor_ref}: belongs to both a gemstone and a product`);
      if (!isGemstone && !isProduct) continue;

      const ownerKind: OwnerKind = isGemstone ? 'gemstone' : 'product';
      const ownerId = Number(isGemstone ? record.gemstone_id : record.product_id);
      const alt = String(isGemstone ? record.gemstone_name : record.product_name ?? record.vendor_ref);
      sourceImages += asUrls(record.image_urls).length;
      sourceVideos += asUrls(record.video_urls).length;

      const images = selectImages(asUrls(record.image_urls));
      const videos = selectVideos(asUrls(record.video_urls));
      if (!images.length && !videos.length) {
        itemsWithoutMedia += 1;
        continue;
      }
      itemsWithMedia += 1;
      images.forEach((url, index) => {
        assets.push({
          ownerKind, ownerId,
          role: index === 0 ? 'PRIMARY' : 'GALLERY',
          kind: 'IMAGE', url, position: index, alt,
        });
      });
      videos.forEach((url, index) => {
        assets.push({
          ownerKind, ownerId, role: 'VIDEO', kind: 'VIDEO', url, position: index, alt,
        });
      });
    }

    for (const batch of chunks(assets, 500)) {
      await client.query(
        `INSERT INTO fresh.assets (owner_kind, owner_id, role, kind, url, position, alt)
         SELECT * FROM unnest(
           $1::text[], $2::bigint[], $3::fresh.asset_role[],
           $4::fresh.asset_kind[], $5::text[], $6::int[], $7::text[]
         )`,
        [
          batch.map((r) => r.ownerKind), batch.map((r) => r.ownerId),
          batch.map((r) => r.role), batch.map((r) => r.kind),
          batch.map((r) => r.url), batch.map((r) => r.position),
          batch.map((r) => r.alt),
        ],
      );
    }

    const result = await client.query(`
      SELECT
        (SELECT count(*)::int FROM fresh.assets) AS assets,
        (SELECT count(*)::int FROM fresh.assets WHERE kind='IMAGE') AS images,
        (SELECT count(*)::int FROM fresh.assets WHERE kind='VIDEO') AS videos,
        (SELECT count(*)::int FROM fresh.assets WHERE role='PRIMARY') AS primaries,
        (SELECT count(DISTINCT (owner_kind || ':' || owner_id))::int FROM fresh.assets) AS owners,
        (SELECT count(*)::int FROM (
          SELECT owner_kind, owner_id FROM fresh.assets
          GROUP BY owner_kind, owner_id
          HAVING count(*) FILTER (WHERE kind='IMAGE') > 10
              OR count(*) FILTER (WHERE kind IN ('VIDEO','GIF')) > 5
        ) too_many) AS over_limit,
        (SELECT count(*)::int FROM fresh.assets WHERE url !~ '^https://') AS bad_urls,
        (SELECT count(*)::int FROM fresh.assets WHERE kind='CERTIFICATE') AS certificates
    `);
    const counts = result.rows[0]!;
    if (Number(counts.over_limit) !== 0) fail(`media limit violated on ${counts.over_limit} owners`);
    if (Number(counts.bad_urls) !== 0) fail(`non-https asset URLs: ${counts.bad_urls}`);
    if (Number(counts.assets) !== assets.length) fail(`asset count mismatch: expected ${assets.length}, got ${counts.assets}`);
    if (Number(counts.images) !== assets.filter((a) => a.kind === 'IMAGE').length) fail('image count mismatch');
    if (Number(counts.videos) !== assets.filter((a) => a.kind === 'VIDEO').length) fail('video count mismatch');
    if (Number(counts.primaries) !== assets.filter((a) => a.role === 'PRIMARY').length) fail('primary count mismatch');
    if (Number(counts.certificates) !== 0) fail('certificate assets must not be attached publicly');

    console.log(`mode=${apply ? 'APPLY' : 'CHECK'}`);
    console.log(`records=${selected.length} items_with_media=${itemsWithMedia} items_without_media=${itemsWithoutMedia}`);
    console.log(`assets=${counts.assets} images=${counts.images} videos=${counts.videos} primaries=${counts.primaries}`);
    console.log(`owners=${counts.owners} source_images_seen=${sourceImages} source_videos_seen=${sourceVideos}`);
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
