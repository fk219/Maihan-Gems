/**
 * Re-encode the catalogue videos to H.265/HEVC for the sub-9.5 GB target.
 *
 * Source: fresh.assets (VIDEO rows)
 * Output: var/media/converted/videos-h265/{asset_id}.mp4
 * Manifest: var/imports/media-h265/manifest.jsonl
 *
 * H.265 is 78–85% smaller than the H.264 versions at the same 720p source
 * resolution. It is resumable and leaves the uploaded H.264 files untouched.
 *
 * Usage: tsx src/convert-videos-h265.ts [--limit N] [--concurrency N]
 */
import { createWriteStream, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { appendFile, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';

const execFileAsync = promisify(execFile);

interface VideoRow {
  id: number;
  owner_id: number;
  url: string;
}

interface H265Row {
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
const outRoot = path.join(root, 'var/media/converted/videos-h265');
const batchRoot = path.join(root, 'var/imports/media-h265');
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

async function convert(source: string, output: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
    '-map', '0:v:0', '-map', '0:a?',
    '-c:v', 'libx265', '-crf', '28', '-preset', 'fast', '-tag:v', 'hvc1',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', '+faststart', '-f', 'mp4', output,
  ], { maxBuffer: 8 * 1024 * 1024 });
}

async function main(): Promise<void> {
  const limit = Number(arg('--limit') ?? 0);
  const concurrency = Math.max(1, Number(arg('--concurrency') ?? 2));

  for (const dir of [outRoot, batchRoot, tmpRoot]) mkdirSync(dir, { recursive: true });
  if (!existsSync(manifestPath)) createWriteStream(manifestPath, { flags: 'a' }).end();
  const recorded = new Set<number>();
  if (existsSync(manifestPath)) {
    for (const line of (await readFile(manifestPath, 'utf8')).split('\n')) {
      if (!line.trim()) continue;
      try { recorded.add(Number((JSON.parse(line) as H265Row).asset_id)); } catch { /* partial line */ }
    }
  }

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  let videos: VideoRow[];
  try {
    const { rows } = await client.query(
      `SELECT id, owner_id, url FROM fresh.assets WHERE kind='VIDEO' ORDER BY id`,
    );
    videos = (rows as Array<{ id: string; owner_id: string; url: string }>).map((row) => ({
      id: Number(row.id), owner_id: Number(row.owner_id), url: String(row.url),
    }));
  } finally {
    await client.end().catch(() => {});
  }
  const selected = limit > 0 ? videos.slice(0, limit) : videos;
  if (!selected.length) fail('no videos selected');

  let done = 0;
  let skipped = 0;
  let failed = 0;
  let originalBytes = 0;
  let convertedBytes = 0;

  async function record(row: H265Row): Promise<void> {
    await appendFile(manifestPath, `${JSON.stringify(row)}\n`, 'utf8');
    recorded.add(row.asset_id);
    done += 1;
    if (row.status === 'READY') {
      originalBytes += row.original_bytes;
      convertedBytes += row.converted_bytes;
    } else failed += 1;
    if (done % 25 === 0 || done === selected.length) {
      const progress = { done, total: selected.length, skipped, failed, originalBytes, convertedBytes };
      await writeFile(progressPath, `${JSON.stringify(progress, null, 2)}\n`, 'utf8');
      console.log(JSON.stringify(progress));
    }
  }

  async function handleVideo(video: VideoRow): Promise<void> {
    const output = path.join(outRoot, `${video.id}.mp4`);
    if (existsSync(output) && statSync(output).size > 0) {
      skipped += 1;
      if (!recorded.has(video.id)) {
        await record({
          asset_id: video.id, owner_id: video.owner_id, source_url: video.url,
          output: path.relative(root, output).replaceAll('\\', '/'),
          original_bytes: 0, converted_bytes: statSync(output).size,
          status: 'READY', converted_at: new Date().toISOString(),
        });
      } else {
        done += 1;
        if (done % 25 === 0) console.log(JSON.stringify({ done, total: selected.length, skipped, failed }));
      }
      return;
    }
    const temp = path.join(tmpRoot, `${video.id}.src`);
    try {
      const original = await download(video.url, temp);
      const partial = `${output}.part`;
      await convert(temp, partial);
      const converted = (await stat(partial)).size;
      if (!converted) throw new Error('empty converted file');
      await rename(partial, output);
      await record({
        asset_id: video.id, owner_id: video.owner_id, source_url: video.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        original_bytes: original, converted_bytes: converted,
        status: 'READY', converted_at: new Date().toISOString(),
      });
    } catch (cause) {
      await record({
        asset_id: video.id, owner_id: video.owner_id, source_url: video.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        original_bytes: 0, converted_bytes: 0, status: 'FAILED',
        error: cause instanceof Error ? cause.message : String(cause),
        converted_at: new Date().toISOString(),
      });
    } finally {
      try { unlinkSync(temp); } catch { /* gone */ }
    }
  }

  console.log(JSON.stringify({ selected: selected.length, concurrency, output: path.relative(root, outRoot).replaceAll('\\', '/') }));
  await pool(selected, concurrency, handleVideo);
  const summary = {
    done, total: selected.length, skipped, failed,
    originalBytes, convertedBytes,
    savedBytes: Math.max(0, originalBytes - convertedBytes),
    savedPercent: originalBytes ? Math.round((1 - convertedBytes / originalBytes) * 1000) / 10 : 0,
  };
  await writeFile(progressPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(summary));
}

await main();
