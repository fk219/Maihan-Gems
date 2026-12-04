/**
 * Point fresh.assets setting images at the Cloudflare R2 public origin.
 *
 * The converted files are staged as:
 *   var/media/converted/settings/{asset_id}.webp
 * and uploaded to:
 *   media/settings/{asset_id}.webp
 *
 * Writes a rollback backup of every previous URL, updates in batches, and
 * verifies that every setting image row points at the new origin.
 *
 * Usage:
 *   tsx src/switch-setting-assets-to-r2.ts --base https://pub-xxxx.r2.dev --check
 *   tsx src/switch-setting-assets-to-r2.ts --base https://pub-xxxx.r2.dev --apply
 */
import { createWriteStream, mkdirSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const root = path.resolve(import.meta.dirname, '../../..');
const backupDir = path.join(root, 'var/imports/r2-cutover');

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

async function main(): Promise<void> {
  const base = (arg('--base') ?? '').replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base)) fail('--base must be an https origin');
  const apply = process.argv.includes('--apply');

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT id, url FROM fresh.assets
        WHERE owner_kind = 'setting' AND kind = 'IMAGE'
        ORDER BY id`,
    );
    const assets = (rows as Array<{ id: string; url: string }>).map((row) => ({
      id: Number(row.id), url: String(row.url),
    }));
    if (!assets.length) fail('no setting image assets found');

    const target = (id: number): string => `${base}/media/settings/${id}.webp`;
    const already = assets.filter((row) => row.url.startsWith(base)).length;

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'check',
      base,
      assets: assets.length,
      already_on_origin: already,
      sample: assets.slice(0, 3).map((row) => ({ id: row.id, from: row.url, to: target(row.id) })),
    }, null, 2));

    if (!apply) return;

    mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `setting-assets-url-backup-${stamp}.jsonl`);
    const backup = createWriteStream(backupPath, { flags: 'a' });
    for (const row of assets) backup.write(`${JSON.stringify({ id: row.id, url: row.url })}\n`);
    await new Promise<void>((resolve) => backup.end(() => resolve()));

    await client.query('BEGIN');
    try {
      for (let offset = 0; offset < assets.length; offset += 500) {
        const batch = assets.slice(offset, offset + 500);
        const values = batch.map((_, index) => `($${index * 2 + 1}::bigint,$${index * 2 + 2}::text)`);
        const params = batch.flatMap((row) => [row.id, target(row.id)]);
        await client.query(
          `UPDATE fresh.assets AS a
              SET url = v.url
             FROM (VALUES ${values.join(',')}) AS v(id, url)
            WHERE a.id = v.id AND a.owner_kind = 'setting' AND a.kind = 'IMAGE'`,
          params,
        );
      }

      const verify = await client.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE url LIKE $1)::int AS on_origin
           FROM fresh.assets
          WHERE owner_kind = 'setting' AND kind = 'IMAGE'`,
        [`${base}/media/settings/%`],
      );
      const total = Number(verify.rows[0]!.total);
      const onOrigin = Number(verify.rows[0]!.on_origin);
      if (onOrigin !== total) throw new Error(`verification failed: ${onOrigin}/${total}`);

      await client.query('COMMIT');
      console.log(JSON.stringify({
        committed: true, assets: total, on_origin: onOrigin,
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
