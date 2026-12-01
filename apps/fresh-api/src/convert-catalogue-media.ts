/**
 * Convert the catalogue's display media to smaller web formats.
 *
 * Images -> WebP q80 (no resize)
 * Videos -> H.264 CRF23 + AAC (if audio) + faststart
 *
 * Output is staged under var/media/converted and recorded in a resumable
 * manifest. The database URLs are not changed; the R2/ImageKit upload step
 * will use this manifest.
 *
 * Usage:
 *   tsx src/convert-catalogue-media.ts --kind image
 *   tsx src/convert-catalogue-media.ts --kind video
 *   tsx src/convert-catalogue-media.ts --kind all
 * Optional: --limit N, --image-concurrency N, --video-concurrency N
 */
import { createWriteStream, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { appendFile, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';

const execFileAsync = promisify(execFile);

type AssetKind = 'IMAGE' | 'VIDEO';

interface AssetRow {
  id: number;
  owner_kind: string;
  owner_id: number;
  kind: AssetKind;
  url: string;
}

interface ManifestRow {
  asset_id: number;
  owner_kind: string;
  owner_id: number;
  kind: AssetKind;
  source_url: string;
  output: string;
  format: 'webp' | 'h264';
  original_bytes: number;
  converted_bytes: number;
  saved_bytes: number;
  status: 'READY' | 'FAILED';
  error?: string;
  converted_at: string;
}

const root = path.resolve(import.meta.dirname, '../../..');
const outRoot = path.join(root, 'var/media/converted');
const batchRoot = path.join(root, 'var/imports/media-webp-h264');
const tmpRoot = path.join(batchRoot, 'tmp');
const manifestPath = path.join(batchRoot, 'manifest.jsonl');
const progressPath = path.join(batchRoot, 'progress.json');

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

async function pool<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      await fn(items[index]!);
    }
  });
  await Promise.all(workers);
}

function extFor(kind: AssetKind): string {
  return kind === 'IMAGE' ? '.webp' : '.mp4';
}

function formatFor(kind: AssetKind): 'webp' | 'h264' {
  return kind === 'IMAGE' ? 'webp' : 'h264';
}

async function download(url: string, destination: string): Promise<number> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length) throw new Error('empty response');
      await writeFile(destination, bytes);
      return bytes.length;
    } catch (cause) {
      lastError = cause;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function convertImage(source: string, output: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
    '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6',
    '-f', 'webp', output,
  ], { maxBuffer: 8 * 1024 * 1024 });
}

async function convertVideo(source: string, output: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
    '-map', '0:v:0', '-map', '0:a?',
    '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', '+faststart', '-f', 'mp4', output,
  ], { maxBuffer: 8 * 1024 * 1024 });
}

async function main(): Promise<void> {
  const kindArg = (arg('--kind') ?? 'all').toLowerCase();
  if (!['all', 'image', 'video'].includes(kindArg)) fail('--kind must be all, image or video');
  const limit = Number(arg('--limit') ?? 0);
  const imageConcurrency = Math.max(1, Number(arg('--image-concurrency') ?? 6));
  const videoConcurrency = Math.max(1, Number(arg('--video-concurrency') ?? 2));

  for (const dir of [outRoot, batchRoot, tmpRoot, path.join(outRoot, 'images'), path.join(outRoot, 'videos')]) {
    mkdirSync(dir, { recursive: true });
  }
  if (!existsSync(manifestPath)) createWriteStream(manifestPath, { flags: 'a' }).end();
  const recorded = new Set<number>();
  if (existsSync(manifestPath)) {
    for (const line of (await readFile(manifestPath, 'utf8')).split('\n')) {
      if (!line.trim()) continue;
      try {
        const row = JSON.parse(line) as ManifestRow;
        recorded.add(Number(row.asset_id));
      } catch { /* ignore a partial final line */ }
    }
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  let assets: AssetRow[];
  try {
    const { rows } = await client.query(
      `SELECT id, owner_kind, owner_id, kind::text AS kind, url
       FROM fresh.assets
       WHERE kind IN ('IMAGE','VIDEO')
       ORDER BY id`,
    );
    assets = (rows as Array<{ id: string; owner_kind: string; owner_id: string; kind: AssetKind; url: string }>).map((row) => ({
      id: Number(row.id),
      owner_kind: String(row.owner_kind),
      owner_id: Number(row.owner_id),
      kind: row.kind,
      url: String(row.url),
    }));
  } finally {
    await client.end().catch(() => {});
  }

  const wanted = assets.filter((asset) => kindArg === 'all' || (kindArg === 'image' ? asset.kind === 'IMAGE' : asset.kind === 'VIDEO'));
  const selected = limit > 0 ? wanted.slice(0, limit) : wanted;
  if (!selected.length) fail('no assets selected');

  let done = 0;
  let skipped = 0;
  let failed = 0;
  let originalBytes = 0;
  let convertedBytes = 0;

  async function record(row: ManifestRow): Promise<void> {
    await appendFile(manifestPath, `${JSON.stringify(row)}\n`, 'utf8');
    recorded.add(row.asset_id);
    done += 1;
    if (row.status === 'READY') {
      originalBytes += row.original_bytes;
      convertedBytes += row.converted_bytes;
    } else {
      failed += 1;
    }
    if (done % 25 === 0 || done === selected.length) {
      const progress = { done, total: selected.length, skipped, failed, originalBytes, convertedBytes };
      await writeFile(progressPath, `${JSON.stringify(progress, null, 2)}\n`, 'utf8');
      console.log(JSON.stringify(progress));
    }
  }

  async function convert(asset: AssetRow): Promise<void> {
    const folder = asset.kind === 'IMAGE' ? 'images' : 'videos';
    const output = path.join(outRoot, folder, `${asset.id}${extFor(asset.kind)}`);
    if (existsSync(output) && statSync(output).size > 0) {
      skipped += 1;
      if (!recorded.has(asset.id)) {
        await record({
          asset_id: asset.id, owner_kind: asset.owner_kind, owner_id: asset.owner_id,
          kind: asset.kind, source_url: asset.url,
          output: path.relative(root, output).replaceAll('\\', '/'),
          format: formatFor(asset.kind), original_bytes: 0,
          converted_bytes: statSync(output).size, saved_bytes: 0, status: 'READY',
          converted_at: new Date().toISOString(),
        });
      } else {
        done += 1;
        if (done % 25 === 0) console.log(JSON.stringify({ done, total: selected.length, skipped, failed }));
      }
      return;
    }
    const temp = path.join(tmpRoot, `${asset.id}.src`);
    try {
      const original = await download(asset.url, temp);
      const partial = `${output}.part`;
      if (asset.kind === 'IMAGE') await convertImage(temp, partial);
      else await convertVideo(temp, partial);
      const converted = (await stat(partial)).size;
      if (!converted) throw new Error('empty converted file');
      await rename(partial, output);
      await record({
        asset_id: asset.id, owner_kind: asset.owner_kind, owner_id: asset.owner_id,
        kind: asset.kind, source_url: asset.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        format: formatFor(asset.kind), original_bytes: original, converted_bytes: converted,
        saved_bytes: Math.max(0, original - converted), status: 'READY',
        converted_at: new Date().toISOString(),
      });
    } catch (cause) {
      await record({
        asset_id: asset.id, owner_kind: asset.owner_kind, owner_id: asset.owner_id,
        kind: asset.kind, source_url: asset.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        format: formatFor(asset.kind), original_bytes: 0, converted_bytes: 0,
        saved_bytes: 0, status: 'FAILED',
        error: cause instanceof Error ? cause.message : String(cause),
        converted_at: new Date().toISOString(),
      });
    } finally {
      try { unlinkSync(temp); } catch { /* already gone */ }
    }
  }

  console.log(JSON.stringify({
    selected: selected.length,
    images: selected.filter((a) => a.kind === 'IMAGE').length,
    videos: selected.filter((a) => a.kind === 'VIDEO').length,
    imageConcurrency, videoConcurrency,
    output: path.relative(root, outRoot).replaceAll('\\', '/'),
  }));

  const images = selected.filter((a) => a.kind === 'IMAGE');
  const videos = selected.filter((a) => a.kind === 'VIDEO');
  await Promise.all([
    pool(images, imageConcurrency, convert),
    pool(videos, videoConcurrency, convert),
  ]);

  const summary = {
    done,
    total: selected.length,
    skipped,
    failed,
    originalBytes,
    convertedBytes,
    savedBytes: Math.max(0, originalBytes - convertedBytes),
    savedPercent: originalBytes ? Math.round((1 - convertedBytes / originalBytes) * 1000) / 10 : 0,
  };
  await writeFile(progressPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(summary));
}

await main();
