/**
 * Verify the staged WebP/H.264 conversion batch.
 *
 * Reads var/imports/media-webp-h264/manifest.jsonl, checks every READY output
 * exists and is non-empty, reports unique asset coverage against fresh.assets,
 * and lists failures. Read-only; never modifies the database or files.
 *
 * Usage: tsx src/verify-converted-media.ts
 */
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

interface ManifestRow {
  asset_id: number;
  owner_kind: string;
  owner_id: number;
  kind: 'IMAGE' | 'VIDEO';
  source_url: string;
  output: string;
  format: 'webp' | 'h264';
  original_bytes: number;
  converted_bytes: number;
  saved_bytes: number;
  status: 'READY' | 'FAILED' | 'SKIPPED';
  error?: string;
  converted_at: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const manifestPath = path.join(root, 'var/imports/media-webp-h264/manifest.jsonl');

async function main(): Promise<void> {
  const text = await readFile(manifestPath, 'utf8').catch(() => '');
  if (!text.trim()) throw new Error(`manifest not found or empty: ${manifestPath}`);

  const latest = new Map<number, ManifestRow>();
  let malformed = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line) as ManifestRow;
      latest.set(Number(row.asset_id), row);
    } catch {
      malformed += 1;
    }
  }

  const rows = [...latest.values()];
  const ready = rows.filter((row) => row.status === 'READY');
  const failed = rows.filter((row) => row.status === 'FAILED');
  const skipped = rows.filter((row) => row.status === 'SKIPPED');
  const missing: ManifestRow[] = [];
  const zero: ManifestRow[] = [];
  let actualConverted = 0;
  let actualOriginal = 0;
  let images = 0;
  let videos = 0;

  for (const row of ready) {
    try {
      const info = await stat(path.join(root, row.output));
      if (!info.isFile() || info.size === 0) zero.push(row);
      else {
        actualConverted += info.size;
        actualOriginal += Number(row.original_bytes) || 0;
        if (row.kind === 'IMAGE') images += 1;
        else videos += 1;
      }
    } catch {
      missing.push(row);
    }
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  let dbAssets = 0;
  try {
    const result = await client.query(`SELECT count(*)::int AS n FROM fresh.assets WHERE kind IN ('IMAGE','VIDEO')`);
    dbAssets = Number(result.rows[0]!.n);
  } finally {
    await client.end().catch(() => {});
  }

  const coverage = dbAssets ? Math.round((ready.length / dbAssets) * 1000) / 10 : 0;
  const savings = actualOriginal ? Math.round((1 - actualConverted / actualOriginal) * 1000) / 10 : 0;

  console.log(JSON.stringify({
    db_assets: dbAssets,
    manifest_unique: rows.length,
    ready: ready.length,
    failed: failed.length,
    skipped: skipped.length,
    missing_outputs: missing.length,
    zero_byte_outputs: zero.length,
    malformed_manifest_lines: malformed,
    images,
    videos,
    coverage_percent: coverage,
    original_bytes: actualOriginal,
    converted_bytes: actualConverted,
    saved_bytes: Math.max(0, actualOriginal - actualConverted),
    saved_percent: savings,
  }, null, 2));

  if (failed.length) {
    console.log('\nFAILED:');
    for (const row of failed) console.log(JSON.stringify({ asset_id: row.asset_id, kind: row.kind, url: row.source_url, error: row.error }));
  }
  if (skipped.length) {
    console.log('\nSKIPPED:');
    for (const row of skipped) console.log(JSON.stringify({ asset_id: row.asset_id, kind: row.kind, url: row.source_url, error: row.error }));
  }
  if (missing.length) {
    console.log('\nMISSING OUTPUTS:');
    for (const row of missing) console.log(JSON.stringify({ asset_id: row.asset_id, output: row.output }));
  }
  if (zero.length) {
    console.log('\nZERO-BYTE OUTPUTS:');
    for (const row of zero) console.log(JSON.stringify({ asset_id: row.asset_id, output: row.output }));
  }

  if (failed.length || missing.length || zero.length || ready.length < dbAssets) process.exitCode = 1;
}

await main();
