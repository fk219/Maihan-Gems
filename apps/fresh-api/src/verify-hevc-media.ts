/**
 * Verify the staged HEVC video batch.
 *
 * Reads var/imports/media-hevc/manifest.jsonl, checks every READY output
 * exists, is non-empty, is HEVC, stays within the 1920 px cap, matches the
 * recorded duration, and is faststart (moov before mdat). Also reports exact
 * library totals: HEVC videos + the already-verified WebP image batch.
 *
 * Read-only; never modifies the database or files.
 *
 * Usage: tsx src/verify-hevc-media.ts
 */
import { open, readFile, stat, writeFile } from 'node:fs/promises';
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
  engine: 'qsv' | 'libx265';
  original_bytes: number;
  converted_bytes: number;
  source_width: number;
  source_height: number;
  output_width: number;
  output_height: number;
  duration_seconds: number;
  status: 'READY' | 'FAILED';
  fallback: boolean;
  error?: string;
  converted_at: string;
}

interface ImageRow {
  asset_id: number;
  kind: 'IMAGE' | 'VIDEO';
  converted_bytes: number;
  status: 'READY' | 'FAILED' | 'SKIPPED';
}

interface Probe {
  codec: string;
  width: number;
  height: number;
  duration: number;
}

const root = path.resolve(import.meta.dirname, '../../..');
const manifestPath = path.join(root, 'var/imports/media-hevc/manifest.jsonl');
const imageManifestPath = path.join(root, 'var/imports/media-webp-h264/manifest.jsonl');
const reportPath = path.join(root, 'var/imports/media-hevc/verification.json');

function parseManifest<T>(text: string): { rows: T[]; malformed: number } {
  const latest = new Map<number, T>();
  let malformed = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line) as T & { asset_id: number };
      latest.set(Number(row.asset_id), row);
    } catch {
      malformed += 1;
    }
  }
  return { rows: [...latest.values()], malformed };
}

async function probe(file: string): Promise<Probe> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height:format=duration',
    '-of', 'json', file,
  ]);
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_name?: string; width?: number; height?: number }>;
    format?: { duration?: string };
  };
  const stream = parsed.streams?.[0] ?? {};
  return {
    codec: String(stream.codec_name ?? ''),
    width: Number(stream.width) || 0,
    height: Number(stream.height) || 0,
    duration: Number(parsed.format?.duration) || 0,
  };
}

/** True when the top-level moov box appears before mdat. */
async function isFaststart(file: string): Promise<boolean> {
  const handle = await open(file, 'r');
  try {
    const size = (await handle.stat()).size;
    let offset = 0;
    const header = Buffer.alloc(16);
    while (offset + 8 <= size) {
      const read = await handle.read(header, 0, Math.min(16, size - offset), offset);
      if (read.bytesRead < 8) return false;
      let boxSize = header.readUInt32BE(0);
      const type = header.toString('ascii', 4, 8);
      let headerSize = 8;
      if (boxSize === 1) {
        if (read.bytesRead < 16) return false;
        boxSize = Number(header.readBigUInt64BE(8));
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = size - offset;
      }
      if (boxSize < headerSize) return false;
      if (type === 'moov') return true;
      if (type === 'mdat') return false;
      offset += boxSize;
    }
    return false;
  } finally {
    await handle.close();
  }
}

async function pool<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      await fn(items[index]!);
    }
  });
  await Promise.all(workers);
}

async function main(): Promise<void> {
  const text = await readFile(manifestPath, 'utf8').catch(() => '');
  if (!text.trim()) throw new Error(`manifest not found or empty: ${manifestPath}`);
  const { rows, malformed } = parseManifest<ManifestRow>(text);
  const ready = rows.filter((row) => row.status === 'READY');
  const failed = rows.filter((row) => row.status === 'FAILED');

  const missing: number[] = [];
  const zero: number[] = [];
  const wrongCodec: Array<{ asset_id: number; codec: string }> = [];
  const overCap: Array<{ asset_id: number; width: number; height: number }> = [];
  const durationDrift: Array<{ asset_id: number; expected: number; actual: number }> = [];
  const notFaststart: number[] = [];
  const unreadable: Array<{ asset_id: number; error: string }> = [];

  let totalBytes = 0;
  let originalBytes = 0;
  let qsv = 0;
  let x265 = 0;
  const sizes: Array<{ asset_id: number; bytes: number }> = [];

  await pool(ready, 8, async (row) => {
    const file = path.join(root, row.output);
    let info: Awaited<ReturnType<typeof stat>>;
    try {
      info = await stat(file);
    } catch {
      missing.push(row.asset_id);
      return;
    }
    if (!info.isFile() || info.size === 0) {
      zero.push(row.asset_id);
      return;
    }
    totalBytes += info.size;
    originalBytes += Number(row.original_bytes) || 0;
    sizes.push({ asset_id: row.asset_id, bytes: info.size });
    if (row.engine === 'qsv') qsv += 1;
    else x265 += 1;

    try {
      const media = await probe(file);
      if (media.codec !== 'hevc') wrongCodec.push({ asset_id: row.asset_id, codec: media.codec });
      if (media.width > 1920 || media.height > 1920) {
        overCap.push({ asset_id: row.asset_id, width: media.width, height: media.height });
      }
      if (row.duration_seconds > 0 && Math.abs(media.duration - row.duration_seconds) > 1) {
        durationDrift.push({
          asset_id: row.asset_id,
          expected: row.duration_seconds,
          actual: Math.round(media.duration * 100) / 100,
        });
      }
    } catch (cause) {
      unreadable.push({ asset_id: row.asset_id, error: cause instanceof Error ? cause.message : String(cause) });
      return;
    }

    if (!(await isFaststart(file))) notFaststart.push(row.asset_id);
  });

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  let dbVideos = 0;
  try {
    const result = await client.query(`SELECT count(*)::int AS n FROM fresh.assets WHERE kind='VIDEO'`);
    dbVideos = Number(result.rows[0]!.n);
  } finally {
    await client.end().catch(() => {});
  }

  let imageBytes = 0;
  let imageCount = 0;
  const imageText = await readFile(imageManifestPath, 'utf8').catch(() => '');
  if (imageText.trim()) {
    const parsed = parseManifest<ImageRow>(imageText);
    for (const row of parsed.rows) {
      if (row.status !== 'READY' || row.kind !== 'IMAGE') continue;
      imageBytes += Number(row.converted_bytes) || 0;
      imageCount += 1;
    }
  }

  sizes.sort((a, b) => b.bytes - a.bytes);
  const libraryBytes = totalBytes + imageBytes;
  const report = {
    manifest_unique: rows.length,
    manifest_ready: ready.length,
    manifest_failed: failed.length,
    malformed_manifest_lines: malformed,
    db_videos: dbVideos,
    coverage_percent: dbVideos ? Math.round((ready.length / dbVideos) * 1000) / 10 : 0,
    engine_qsv: qsv,
    engine_libx265_fallback: x265,
    missing_outputs: missing.length,
    zero_byte_outputs: zero.length,
    wrong_codec: wrongCodec.length,
    over_1920_cap: overCap.length,
    duration_drift_over_1s: durationDrift.length,
    not_faststart: notFaststart.length,
    unreadable: unreadable.length,
    hevc_original_bytes: originalBytes,
    hevc_converted_bytes: totalBytes,
    hevc_saved_percent: originalBytes ? Math.round((1 - totalBytes / originalBytes) * 1000) / 10 : 0,
    images: { count: imageCount, bytes: imageBytes },
    library_bytes: libraryBytes,
    library_gb: Math.round((libraryBytes / 1e9) * 100) / 100,
    library_gib: Math.round((libraryBytes / 1024 ** 3) * 100) / 100,
    under_9_5_gb: libraryBytes / 1e9 <= 9.5,
    largest: sizes.slice(0, 5),
    smallest: sizes.slice(-5).reverse(),
  };

  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report, null, 2));

  if (failed.length) {
    console.log('\nFAILED:');
    for (const row of failed) console.log(JSON.stringify({ asset_id: row.asset_id, url: row.source_url, error: row.error }));
  }
  for (const [label, list] of Object.entries({ missing, zero, wrongCodec, overCap, durationDrift, notFaststart, unreadable })) {
    if (!list.length) continue;
    console.log(`\n${label.toUpperCase()}:`);
    for (const item of list.slice(0, 50)) console.log(JSON.stringify(item));
  }

  const bad = failed.length + missing.length + zero.length + wrongCodec.length + overCap.length + durationDrift.length + notFaststart.length + unreadable.length;
  if (bad || ready.length < dbVideos) process.exitCode = 1;
}

await main();
