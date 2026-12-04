/**
 * Populate setting_compatible_shapes from observed DYO configurations.
 *
 * Source: naturalgemstones_dump/reverse_engineered/data/urls.jsonl
 * Each `/design-your-own/review/...-{shape}-{weight}ct-...-js{design}{metal}-{stone}`
 * URL is evidence that the setting variant was configured with that stone shape.
 * Only observed pairs are inserted; nothing is inferred.
 *
 * Usage: tsx src/import-setting-shapes.ts --check
 *        tsx src/import-setting-shapes.ts --apply
 */
import { createReadStream } from 'node:fs';
import readline from 'node:readline';
import path from 'node:path';
import pg from 'pg';

interface UrlRow {
  url: string;
  url_type?: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const archive = path.join(root, '..', 'Maihan Gems', 'naturalgemstones', 'naturalgemstones_dump', 'reverse_engineered', 'data', 'urls.jsonl');

async function readJsonl<T>(file: string): Promise<T[]> {
  const rows: T[] = [];
  const rl = readline.createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line) as T); } catch { /* skip */ }
  }
  return rows;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const urls = await readJsonl<UrlRow>(archive);
  const pairs = new Map<string, { settingSku: string; shapeSlug: string; sourceUrl: string }>();
  const unmappedShapes = new Map<string, number>();
  const missingSettings = new Map<string, number>();

  for (const row of urls) {
    const url = row.url ?? '';
    if (!url.includes('/design-your-own/review/')) continue;
    const slug = new URL(url).pathname.split('/').pop() ?? '';
    const settingMatch = slug.match(/(?:^|-)(js\d{2,6}[a-z0-9]+)-[a-z]+\d+$/i);
    if (!settingMatch) continue;
    const shapeMatch = slug.match(/(?:ring|earrings?|pendant|necklace|bracelet)s?-([a-z-]+?)-\d+(?:\.\d+)?ct-/i);
    if (!shapeMatch) continue;
    const settingSku = settingMatch[1]!.toUpperCase();
    const shapeSlug = shapeMatch[1]!.toLowerCase();
    const key = `${settingSku}|${shapeSlug}`;
    if (!pairs.has(key)) pairs.set(key, { settingSku, shapeSlug, sourceUrl: url });
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const settings = (await client.query(`SELECT id, ref FROM fresh.settings`)).rows as Array<{ id: string; ref: string }>;
    const shapes = (await client.query(`SELECT id, slug FROM fresh.shapes`)).rows as Array<{ id: string; slug: string }>;
    const settingByRef = new Map(settings.map((s) => [s.ref.toUpperCase(), Number(s.id)]));
    const shapeBySlug = new Map(shapes.map((s) => [s.slug, Number(s.id)]));

    const resolved: Array<{ settingId: number; shapeId: number; settingSku: string; shapeSlug: string }> = [];
    for (const pair of pairs.values()) {
      const settingId = settingByRef.get(pair.settingSku);
      const shapeId = shapeBySlug.get(pair.shapeSlug);
      if (!settingId) { missingSettings.set(pair.settingSku, (missingSettings.get(pair.settingSku) ?? 0) + 1); continue; }
      if (!shapeId) { unmappedShapes.set(pair.shapeSlug, (unmappedShapes.get(pair.shapeSlug) ?? 0) + 1); continue; }
      resolved.push({ settingId, shapeId, settingSku: pair.settingSku, shapeSlug: pair.shapeSlug });
    }

    const coveredSettings = new Set(resolved.map((r) => r.settingId)).size;
    const coveredShapes = new Set(resolved.map((r) => r.shapeId)).size;
    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'check',
      dyo_urls: urls.filter((u) => u.url.includes('/design-your-own/review/')).length,
      observed_pairs: pairs.size,
      resolved_pairs: resolved.length,
      covered_settings: coveredSettings,
      covered_shapes: coveredShapes,
      unmapped_shapes: Object.fromEntries([...unmappedShapes.entries()].sort((a, b) => b[1] - a[1])),
      missing_settings: [...missingSettings.keys()].slice(0, 10),
      sample: resolved.slice(0, 5).map((r) => ({ setting: r.settingSku, shape: r.shapeSlug })),
    }, null, 2));

    if (!apply) return;

    await client.query('BEGIN');
    try {
      for (let offset = 0; offset < resolved.length; offset += 500) {
        const batch = resolved.slice(offset, offset + 500);
        const values = batch.map((_, index) => `($${index * 2 + 1}::bigint,$${index * 2 + 2}::bigint)`);
        const params = batch.flatMap((r) => [r.settingId, r.shapeId]);
        await client.query(
          `INSERT INTO fresh.setting_compatible_shapes (setting_id, shape_id)
           VALUES ${values.join(',')}
           ON CONFLICT DO NOTHING`,
          params,
        );
      }
      const verify = await client.query(`SELECT count(*)::int AS n, count(DISTINCT setting_id)::int AS settings FROM fresh.setting_compatible_shapes`);
      console.log(JSON.stringify({ committed: true, rows: verify.rows[0].n, settings: verify.rows[0].settings }, null, 2));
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
