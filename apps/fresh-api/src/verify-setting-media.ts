/**
 * Verify the staged setting-image conversion and, optionally, the R2 objects.
 *
 * Reads var/imports/settings-media/manifest.jsonl, checks every latest READY
 * output exists and is non-empty, compares coverage against the database, and
 * samples WebP validity. With --base, it also HEADs sampled R2 objects.
 *
 * Usage:
 *   tsx src/verify-setting-media.ts
 *   tsx src/verify-setting-media.ts --base https://pub-xxxx.r2.dev
 */
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';

const execFileAsync = promisify(execFile);

interface ManifestRow {
  asset_id: number;
  owner_id: number;
  source_url: string;
  output: string;
  original_bytes: number;
  converted_bytes: number;
  status: 'READY' | 'FAILED';
  error?: string;
  converted_at: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const manifestPath = path.join(root, 'var/imports/settings-media/manifest.jsonl');

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const base = (arg('--base') ?? '').replace(/\/+$/, '');
  const text = await readFile(manifestPath, 'utf8').catch(() => '');
  if (!text.trim()) throw new Error(`manifest missing: ${manifestPath}`);

  const latest = new Map<number, ManifestRow>();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line) as ManifestRow;
      latest.set(Number(row.asset_id), row);
    } catch { /* partial line */ }
  }
  const rows = [...latest.values()];
  const ready = rows.filter((row) => row.status === 'READY');
  const failed = rows.filter((row) => row.status === 'FAILED');

  let totalBytes = 0;
  let originalBytes = 0;
  const missing: number[] = [];
  const zero: number[] = [];
  const wrongCodec: Array<{ id: number; codec: string }> = [];
  const sizes: Array<{ id: number; bytes: number }> = [];

  for (const row of ready) {
    try {
      const info = await stat(path.join(root, row.output));
      if (!info.isFile() || info.size === 0) { zero.push(row.asset_id); continue; }
      totalBytes += info.size;
      originalBytes += Number(row.original_bytes) || 0;
      sizes.push({ id: row.asset_id, bytes: info.size });
    } catch {
      missing.push(row.asset_id);
    }
  }

  const probeSample = sizes.slice(0, 5);
  for (const sample of probeSample) {
    try {
      const { stdout } = await execFileAsync('ffprobe', [
        '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=codec_name,width,height',
        '-of', 'json', path.join(root, 'var/media/converted/settings', `${sample.id}.webp`),
      ]);
      const parsed = JSON.parse(stdout) as { streams?: Array<{ codec_name?: string }> };
      const codec = String(parsed.streams?.[0]?.codec_name ?? '');
      if (codec !== 'webp') wrongCodec.push({ id: sample.id, codec });
    } catch {
      wrongCodec.push({ id: sample.id, codec: 'unreadable' });
    }
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  let dbAssets = 0;
  try {
    const result = await client.query(
      `SELECT count(*)::int AS n FROM fresh.assets WHERE owner_kind = 'setting' AND kind = 'IMAGE'`,
    );
    dbAssets = Number(result.rows[0]!.n);
  } finally {
    await client.end().catch(() => {});
  }

  const checks: Array<Record<string, unknown>> = [];
  if (base) {
    for (const sample of sizes.sort(() => 0.5 - Math.random()).slice(0, 12)) {
      const url = `${base}/media/settings/${sample.id}.webp`;
      try {
        const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) });
        checks.push({
          id: sample.id, status: res.status,
          type: res.headers.get('content-type'),
          length: Number(res.headers.get('content-length') ?? 0),
          cache: res.headers.get('cache-control'),
        });
      } catch (error) {
        checks.push({ id: sample.id, error: error instanceof Error ? error.message : String(error) });
      }
    }
  }

  const report = {
    manifest_rows: rows.length,
    ready: ready.length,
    failed: failed.length,
    db_assets: dbAssets,
    coverage_percent: dbAssets ? Math.round((ready.length / dbAssets) * 1000) / 10 : 0,
    missing_outputs: missing.length,
    zero_byte_outputs: zero.length,
    wrong_codec: wrongCodec.length,
    original_bytes: originalBytes,
    converted_bytes: totalBytes,
    saved_percent: originalBytes ? Math.round((1 - totalBytes / originalBytes) * 1000) / 10 : 0,
    r2_sample_checks: checks,
  };
  console.log(JSON.stringify({ ...report, largest: sizes.sort((a, b) => b.bytes - a.bytes).slice(0, 5) }, null, 2));

  const badR2 = checks.filter((c) => c['error'] || c['status'] !== 200 || Number(c['length']) <= 0).length;
  if (failed.length || missing.length || zero.length || wrongCodec.length || (base && badR2) || ready.length < dbAssets) {
    process.exitCode = 1;
  }
}

await main();
