/**
 * Import the recovered Natural Gemstones setting catalogue.
 *
 * Sources:
 *   var/imports/settings-live/crawl.jsonl     one row per setting URL
 *   var/imports/settings-live/resolved.jsonl  Nuxt-state price resolutions
 *
 * Identity is decoded from the URL (design code + metal + type + style).
 * A setting is ACTIVE only when its live page returned 200, was not a
 * homepage soft-404, had a numeric price, and exposed at least one image.
 * Everything else is ARCHIVED so the public storefront never shows a broken
 * or price-less setting.
 *
 * Usage:
 *   tsx src/import-settings.ts --check
 *   tsx src/import-settings.ts --apply
 */
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import readline from 'node:readline';
import path from 'node:path';
import pg from 'pg';

interface CrawlRow {
  url: string;
  design_code: string;
  metal_code: string;
  jewellery_type: string;
  style_slug: string;
  sku: string;
  ref: string;
  slug: string;
  status: number;
  final_url?: string;
  gone?: boolean;
  title?: string;
  description?: string;
  price?: number | null;
  images?: string[];
  bytes?: number;
}

interface ResolvedRow {
  url: string;
  final_url?: string;
  status: number;
  state_price?: number | null;
  state_discount?: number | null;
  state_item?: string | null;
  state_design?: string | null;
  state_metal?: string | null;
  price?: number | null;
  images?: string[];
  title?: string;
  description?: string;
}

interface Metal {
  id: number;
  code: string;
  name: string;
}

interface Style {
  id: number;
  name: string;
  slug: string;
}

interface JewelleryType {
  id: number;
  code: string;
  name: string;
}

interface SettingRow {
  ref: string;
  slug: string;
  sku: string;
  name: string;
  design_code: string;
  jewellery_type_id: number;
  style_id: number | null;
  metal_id: number;
  description: string | null;
  price_amount: number | null;
  currency: string;
  status: 'ACTIVE' | 'ARCHIVED';
  images: string[];
  source_url: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const batchRoot = path.join(root, 'var/imports/settings-live');
const crawlPath = path.join(batchRoot, 'crawl.jsonl');
const resolvedPath = path.join(batchRoot, 'resolved.jsonl');
const batch = 'settings-live-2026-12-05';

const metalSlugs: Record<string, string> = {
  W10: '10k-white-gold',
  Y10: '10k-yellow-gold',
  W14: '14k-white-gold',
  Y14: '14k-yellow-gold',
  R14: '14k-rose-gold',
  W18: '18k-white-gold',
  Y18: '18k-yellow-gold',
  R18: '18k-rose-gold',
  PT: 'platinum-950',
  SL: 'silver',
  YW14: '14k-yellow-white',
  WY14: '14k-white-yellow',
  YW18: '18k-yellow-white',
  WY18: '18k-white-yellow',
};

function fail(message: string): never {
  throw new Error(message);
}

async function readJsonl<T>(file: string): Promise<T[]> {
  const rows: T[] = [];
  const rl = readline.createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line) as T); } catch { /* skip malformed */ }
  }
  return rows;
}

function lastSegment(url: string): string {
  return new URL(url).pathname.replace(/^\/+|\/+$/g, '').split('/').pop() ?? '';
}

function identityFromUrl(url: string): { type: string; style: string; slug: string } | null {
  const slug = lastSegment(url);
  const match = slug.match(/^(.+?)-(ring|earring|necklace|pendant)-setting-js\d{2,6}[a-z0-9]+$/i);
  if (!match) return null;
  const [, metalStyle = '', typeWord = ''] = match;
  const prefix = Object.values(metalSlugs).find((value) => metalStyle.startsWith(`${value}-`));
  if (!prefix) return null;
  const style = metalStyle.slice(prefix.length).replace(/^-+|-+$/g, '');
  if (!style) return null;
  return { type: typeWord.toUpperCase(), style, slug };
}

function cleanName(row: CrawlRow, metalName: string, styleName: string | null, typeName: string): string {
  const raw = String(row.title ?? '').trim();
  if (raw && !/^The Natural Gemstone Company\b/i.test(raw)) {
    return raw.replace(/\s*#\s*JS\w+\s*$/i, '').trim();
  }
  return `${metalName} ${styleName ?? ''} ${typeName} Setting`.replace(/\s+/g, ' ').trim();
}

function imageUrl(url: string): string {
  return `${url.replaceAll('&amp;', '&').split('?')[0]}?d=1200x1200&s=ngc`;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const crawl = await readJsonl<CrawlRow>(crawlPath);
  if (!crawl.length) fail(`no crawl rows at ${crawlPath}`);
  const resolved = await readJsonl<ResolvedRow>(resolvedPath);

  const byUrl = new Map<string, CrawlRow>();
  for (const row of crawl) byUrl.set(row.url, row);

  for (const row of resolved) {
    const target = byUrl.get(row.url);
    if (!target) continue;
    target.status = row.status;
    if (row.final_url) target.final_url = row.final_url;
    if (row.state_price != null) target.price = row.state_price;
    if (Array.isArray(row.images) && row.images.length) target.images = row.images;
    if (row.title) target.title = row.title;
    if (row.description) target.description = row.description;
    if (row.final_url === 'https://naturalgemstones.com/') target.gone = true;
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const metals = (await client.query(`SELECT id, code, name FROM fresh.metals ORDER BY id`)).rows as Metal[];
    const styles = (await client.query(`SELECT id, name, slug FROM fresh.setting_styles ORDER BY id`)).rows as Style[];
    const types = (await client.query(`SELECT id, code, name FROM fresh.jewellery_types ORDER BY id`)).rows as JewelleryType[];
    const metalByCode = new Map(metals.map((m) => [m.code, m]));
    const styleBySlug = new Map(styles.map((s) => [s.slug, s]));
    const typeByCode = new Map(types.map((t) => [t.code, t]));

    const rows: SettingRow[] = [];
    const errors: string[] = [];
    let gone = 0;
    let non200 = 0;
    let noPrice = 0;
    let noImages = 0;
    const liveSeen = new Set<string>();

    for (const row of byUrl.values()) {
      const key = `${row.design_code}|${row.metal_code}`;
      if (liveSeen.has(key)) { errors.push(`duplicate variant ${key}`); continue; }
      liveSeen.add(key);

      const metal = metalByCode.get(row.metal_code);
      if (!metal) { errors.push(`unmapped metal ${row.metal_code} for ${row.url}`); continue; }

      let typeCode = row.jewellery_type;
      let styleSlug = row.style_slug;
      let slug = lastSegment(row.final_url && !row.gone ? row.final_url : row.url);
      if (row.final_url && !row.gone) {
        const identity = identityFromUrl(row.final_url);
        if (identity) {
          typeCode = identity.type;
          styleSlug = identity.style;
          slug = identity.slug;
        }
      }

      const type = typeByCode.get(typeCode);
      if (!type) { errors.push(`unmapped type ${typeCode} for ${row.url}`); continue; }
      const style = styleBySlug.get(styleSlug) ?? null;
      if (!style) errors.push(`unmapped style ${styleSlug} for ${row.url}`);

      if (row.gone) gone += 1;
      if (row.status !== 200) non200 += 1;
      if (row.price == null) noPrice += 1;
      const images = [...new Set((row.images ?? []).map(imageUrl))];
      if (!images.length) noImages += 1;

      const live = row.status === 200 && !row.gone && row.price != null && images.length > 0;
      const price = row.price == null ? null : Math.round(Number(row.price) * 100) / 100;
      rows.push({
        ref: row.sku.toUpperCase(),
        slug,
        sku: row.sku.toUpperCase(),
        name: cleanName(row, metal.name, style?.name ?? null, type.name),
        design_code: row.design_code,
        jewellery_type_id: type.id,
        style_id: style?.id ?? null,
        metal_id: metal.id,
        description: row.description ? String(row.description).trim() : null,
        price_amount: live ? price : null,
        currency: 'USD',
        status: live ? 'ACTIVE' : 'ARCHIVED',
        images: live ? images : [],
        source_url: row.final_url ?? row.url,
      });
    }

    const designs = new Set(rows.map((r) => r.design_code));
    const active = rows.filter((r) => r.status === 'ACTIVE');
    const archived = rows.filter((r) => r.status === 'ARCHIVED');
    const report = {
      mode: apply ? 'apply' : 'check',
      batch,
      source_rows: byUrl.size,
      designs: designs.size,
      variants: rows.length,
      active: active.length,
      archived: archived.length,
      gone_soft_404: gone,
      non_200: non200,
      price_missing: noPrice,
      images_missing: noImages,
      active_images: active.reduce((sum, r) => sum + r.images.length, 0),
      unmapped_styles: errors.filter((e) => e.startsWith('unmapped style')).length,
      errors: errors.slice(0, 20),
      sample: active.slice(0, 3).map((r) => ({
        ref: r.ref, slug: r.slug, name: r.name, design_code: r.design_code,
        style_id: r.style_id, metal_id: r.metal_id, price: r.price_amount, images: r.images.length,
      })),
    };

    console.log(JSON.stringify(report, null, 2));

    if (errors.length) fail(`refusing to import: ${errors.length} identity errors`);
    if (rows.length !== 10349) fail(`expected 10349 variants, got ${rows.length}`);
    if (!apply) return;

    mkdirSync(batchRoot, { recursive: true });
    writeFileSync(path.join(batchRoot, 'import-report.json'), `${JSON.stringify({ ...report, applied_at: new Date().toISOString() }, null, 2)}\n`, 'utf8');

    await client.query('BEGIN');
    try {
      await client.query(
        `DELETE FROM fresh.price_history WHERE entity_kind = 'setting' AND reason = $1`,
        [`source-import:${batch}`],
      );

      const ids = new Map<string, number>();
      for (let offset = 0; offset < rows.length; offset += 200) {
        const batchRows = rows.slice(offset, offset + 200);
        const values: string[] = [];
        const params: unknown[] = [];
        batchRows.forEach((row, index) => {
          const base = index * 12;
          params.push(
            row.ref, row.slug, row.sku, row.name, row.design_code, row.jewellery_type_id,
            row.style_id, row.metal_id, row.description, row.price_amount, row.currency, row.status,
          );
          values.push(`($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6}::bigint,$${base + 7}::bigint,$${base + 8}::bigint,$${base + 9},$${base + 10}::numeric,$${base + 11}::char(3),$${base + 12}::fresh.catalog_status)`);
        });
        const inserted = await client.query(
          `INSERT INTO fresh.settings
             (ref, slug, sku, name, design_code, jewellery_type_id, style_id, metal_id,
              description, price_amount, currency, status)
           VALUES ${values.join(',')}
           ON CONFLICT (design_code, metal_id) DO UPDATE SET
             ref = EXCLUDED.ref,
             slug = EXCLUDED.slug,
             sku = EXCLUDED.sku,
             name = EXCLUDED.name,
             jewellery_type_id = EXCLUDED.jewellery_type_id,
             style_id = EXCLUDED.style_id,
             description = EXCLUDED.description,
             price_amount = EXCLUDED.price_amount,
             currency = EXCLUDED.currency,
             status = EXCLUDED.status,
             updated_at = now()
           RETURNING id, ref`,
          params,
        );
        for (const row of inserted.rows as Array<{ id: string; ref: string }>) {
          ids.set(String(row.ref), Number(row.id));
        }
      }

      const existingMedia = await client.query(
        `SELECT DISTINCT owner_id::bigint AS id FROM fresh.assets WHERE owner_kind = 'setting'`,
      );
      const hasMedia = new Set((existingMedia.rows as Array<{ id: string }>).map((row) => Number(row.id)));

      const assetRows: Array<{ ownerId: number; role: string; url: string; position: number; alt: string }> = [];
      for (const row of active) {
        const id = ids.get(row.ref);
        if (!id || hasMedia.has(id)) continue;
        row.images.forEach((url, position) => {
          assetRows.push({
            ownerId: id,
            role: position === 0 ? 'PRIMARY' : 'GALLERY',
            url,
            position,
            alt: `${row.name}${position === 0 ? '' : ` - view ${position + 1}`}`,
          });
        });
      }
      for (let offset = 0; offset < assetRows.length; offset += 500) {
        const batchRows = assetRows.slice(offset, offset + 500);
        const values = batchRows.map((row, index) => {
          const base = index * 7;
          return `($${base + 1}::text,$${base + 2}::bigint,$${base + 3}::fresh.asset_role,$${base + 4}::text,$${base + 5}::int,$${base + 6}::text,$${base + 7}::fresh.asset_kind)`;
        });
        const params = batchRows.flatMap((row) => ['setting', row.ownerId, row.role, row.url, row.position, row.alt, 'IMAGE']);
        await client.query(
          `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position, alt, kind)
           VALUES ${values.join(',')}`,
          params,
        );
      }

      const historyRows: Array<{ entityId: number; amount: number }> = [];
      for (const row of active) {
        const id = ids.get(row.ref);
        if (!id || row.price_amount == null) continue;
        historyRows.push({ entityId: id, amount: row.price_amount });
      }
      for (let offset = 0; offset < historyRows.length; offset += 500) {
        const batchRows = historyRows.slice(offset, offset + 500);
        const values = batchRows.map((row, index) => {
          const base = index * 4;
          return `($${base + 1}::text,$${base + 2}::bigint,$${base + 3}::numeric,'USD',$${base + 4}::text)`;
        });
        const params = batchRows.flatMap((row) => ['setting', row.entityId, row.amount, `source-import:${batch}`]);
        await client.query(
          `INSERT INTO fresh.price_history (entity_kind, entity_id, amount, currency, reason)
           VALUES ${values.join(',')}`,
          params,
        );
      }

      const verify = await client.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status = 'ACTIVE')::int AS active,
                count(*) FILTER (WHERE status = 'ARCHIVED')::int AS archived,
                count(DISTINCT design_code)::int AS designs
           FROM fresh.settings`,
      );
      const assets = await client.query(
        `SELECT count(*)::int AS n FROM fresh.assets WHERE owner_kind = 'setting'`,
      );
      const history = await client.query(
        `SELECT count(*)::int AS n FROM fresh.price_history WHERE entity_kind = 'setting' AND reason = $1`,
        [`source-import:${batch}`],
      );
      console.log(JSON.stringify({
        committed: true,
        settings: verify.rows[0],
        setting_assets: assets.rows[0].n,
        price_history: history.rows[0].n,
      }, null, 2));

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
