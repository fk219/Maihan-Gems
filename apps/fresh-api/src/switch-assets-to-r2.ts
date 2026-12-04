/**
 * Point fresh.assets at the Cloudflare R2 public media origin.
 *
 * The staged conversion produced one object per asset:
 *   media/images/{asset_id}.webp
 *   media/videos/{asset_id}.mp4
 *
 * This script rewrites fresh.assets.url to that origin, writes a rollback
 * backup of the previous URLs, and verifies every row in the same transaction.
 *
 * Usage:
 *   tsx src/switch-assets-to-r2.ts --base https://pub-xxxx.r2.dev --check
 *   tsx src/switch-assets-to-r2.ts --base https://pub-xxxx.r2.dev --apply
 */
import { createWriteStream, mkdirSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';

interface AssetRow {
  id: number;
  kind: 'IMAGE' | 'VIDEO';
  url: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const backupDir = path.join(root, 'var/imports/r2-cutover');

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

function targetUrl(base: string, row: AssetRow): string {
  const folder = row.kind === 'IMAGE' ? 'images' : 'videos';
  const extension = row.kind === 'IMAGE' ? 'webp' : 'mp4';
  return `${base}/media/${folder}/${row.id}.${extension}`;
}

async function main(): Promise<void> {
  const base = (arg('--base') ?? '').replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base)) fail('--base must be an https origin, e.g. https://pub-xxxx.r2.dev');
  const apply = process.argv.includes('--apply');

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT id, kind, url FROM fresh.assets WHERE kind IN ('IMAGE','VIDEO') ORDER BY id`,
    );
    const assets = (rows as Array<{ id: string; kind: 'IMAGE' | 'VIDEO'; url: string }>).map((row) => ({
      id: Number(row.id),
      kind: row.kind,
      url: String(row.url),
    }));
    if (!assets.length) fail('no image/video assets found');

    const images = assets.filter((row) => row.kind === 'IMAGE').length;
    const videos = assets.filter((row) => row.kind === 'VIDEO').length;
    const already = assets.filter((row) => row.url.startsWith(base)).length;

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'check',
      base,
      assets: assets.length,
      images,
      videos,
      already_on_origin: already,
      sample: assets.slice(0, 3).map((row) => ({ id: row.id, kind: row.kind, from: row.url, to: targetUrl(base, row) })),
    }, null, 2));

    if (!apply) {
      return;
    }

    mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `assets-url-backup-${stamp}.jsonl`);
    const backup = createWriteStream(backupPath, { flags: 'a' });
    for (const row of assets) {
      backup.write(`${JSON.stringify({ id: row.id, kind: row.kind, url: row.url })}\n`);
    }
    await new Promise<void>((resolve) => backup.end(() => resolve()));

    await client.query('BEGIN');
    try {
      for (let offset = 0; offset < assets.length; offset += 500) {
        const batch = assets.slice(offset, offset + 500);
        const values: string[] = [];
        const params: Array<string | number> = [];
        batch.forEach((row, index) => {
          params.push(row.id, targetUrl(base, row));
          values.push(`($${index * 2 + 1}::bigint, $${index * 2 + 2}::text)`);
        });
        await client.query(
          `UPDATE fresh.assets AS a
              SET url = v.url
             FROM (VALUES ${values.join(',')}) AS v(id, url)
            WHERE a.id = v.id AND a.kind IN ('IMAGE','VIDEO')`,
          params,
        );
      }

      const verify = await client.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE url LIKE $1)::int AS on_origin
           FROM fresh.assets
          WHERE kind IN ('IMAGE','VIDEO')`,
        [`${base}/media/%`],
      );
      const total = Number(verify.rows[0]!.total);
      const onOrigin = Number(verify.rows[0]!.on_origin);
      if (onOrigin !== total) {
        throw new Error(`verification failed: ${onOrigin}/${total} rows point at the new origin`);
      }

      await client.query('COMMIT');
      console.log(JSON.stringify({
        committed: true,
        assets: total,
        on_origin: onOrigin,
        backup: path.relative(root, backupPath).replaceAll('\\', '/'),
      }, null, 2));
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
