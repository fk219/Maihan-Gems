/**
 * Re-encode the catalogue videos to HEVC for the sub-9.5 GB media budget.
 *
 * Engine `qsv` uses Intel Quick Sync (fast, ~6x realtime at 720p) and is the
 * default. Engine `libx265` is the software fallback and is also used
 * automatically per-file when Quick Sync rejects a source.
 *
 * Output:  var/media/converted/videos-hevc/{asset_id}.mp4   (qsv)
 *          var/media/converted/videos-h265/{asset_id}.mp4   (libx265)
 * Manifest: var/imports/media-hevc/manifest.jsonl
 *           var/imports/media-h265/manifest.jsonl
 *
 * Resumable: an existing non-empty output is reused and only recorded once.
 *
 * Usage: tsx src/convert-videos-h265.ts [--engine qsv|libx265] [--limit N] [--concurrency N]
 */
import { createWriteStream, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { appendFile, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';

const execFileAsync = promisify(execFile);

const MAX_DIMENSION = 1920;
const QSV_QUALITY = 28;
const QSV_MAXRATE = '1400k';
const QSV_BUFSIZE = '2800k';
const X265_CRF = 28;

type Engine = 'qsv' | 'libx265';

interface VideoRow {
  id: number;
  owner_id: number;
  url: string;
}

interface VideoProbe {
  width: number;
  height: number;
  duration: number;
}

interface ManifestRow {
  asset_id: number;
  owner_id: number;
  source_url: string;
  output: string;
  engine: Engine;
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

const root = path.resolve(import.meta.dirname, '../../..');

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function pathsFor(engine: Engine) {
  const batchRoot = path.join(root, engine === 'qsv' ? 'var/imports/media-hevc' : 'var/imports/media-h265');
  return {
    outRoot: path.join(root, engine === 'qsv' ? 'var/media/converted/videos-hevc' : 'var/media/converted/videos-h265'),
    batchRoot,
    tmpRoot: path.join(batchRoot, 'tmp'),
    manifestPath: path.join(batchRoot, 'manifest.jsonl'),
    progressPath: path.join(batchRoot, 'progress.json'),
  };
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
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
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

async function probe(file: string): Promise<VideoProbe> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height:format=duration',
    '-of', 'json', file,
  ]);
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ width?: number; height?: number }>;
    format?: { duration?: string };
  };
  const stream = parsed.streams?.[0] ?? {};
  return {
    width: Number(stream.width) || 0,
    height: Number(stream.height) || 0,
    duration: Number(parsed.format?.duration) || 0,
  };
}

function scaleFilter(probe: VideoProbe): string | null {
  if (probe.width <= MAX_DIMENSION && probe.height <= MAX_DIMENSION) return null;
  const scale = `scale=w='min(iw,${MAX_DIMENSION})':h='min(ih,${MAX_DIMENSION})':force_original_aspect_ratio=decrease`;
  return scale;
}

async function encode(
  engine: Engine,
  source: string,
  output: string,
  probe: VideoProbe,
): Promise<void> {
  const partial = `${output}.part`;
  const scale = scaleFilter(probe);

  if (engine === 'qsv') {
    const filters = [scale, 'format=nv12', 'hwupload=extra_hw_frames=64'].filter(Boolean).join(',');
    await execFileAsync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw',
      '-i', source,
      '-map', '0:v:0', '-map', '0:a?',
      '-vf', filters,
      '-c:v', 'hevc_qsv', '-preset', 'slow',
      '-global_quality', String(QSV_QUALITY), '-look_ahead', '1',
      '-maxrate', QSV_MAXRATE, '-bufsize', QSV_BUFSIZE,
      '-tag:v', 'hvc1',
      '-c:a', 'aac', '-b:a', '96k',
      '-movflags', '+faststart', '-f', 'mp4', partial,
    ], { maxBuffer: 8 * 1024 * 1024 });
  } else {
    const args = [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
      '-map', '0:v:0', '-map', '0:a?',
      ...(scale ? ['-vf', scale] : []),
      '-c:v', 'libx265', '-crf', String(X265_CRF), '-preset', 'fast', '-tag:v', 'hvc1',
      '-c:a', 'aac', '-b:a', '96k',
      '-movflags', '+faststart', '-f', 'mp4', partial,
    ];
    await execFileAsync('ffmpeg', args, { maxBuffer: 8 * 1024 * 1024 });
  }
  const size = (await stat(partial)).size;
  if (!size) throw new Error('empty encoded file');
  await rename(partial, output);
}

async function main(): Promise<void> {
  const requestedEngine = (arg('--engine') ?? 'qsv') as Engine;
  if (requestedEngine !== 'qsv' && requestedEngine !== 'libx265') fail(`unknown engine: ${requestedEngine}`);
  const limit = Number(arg('--limit') ?? 0);
  const concurrency = Math.max(1, Number(arg('--concurrency') ?? 2));
  const { outRoot, batchRoot, tmpRoot, manifestPath, progressPath } = pathsFor(requestedEngine);

  for (const dir of [outRoot, batchRoot, tmpRoot]) mkdirSync(dir, { recursive: true });
  if (!existsSync(manifestPath)) createWriteStream(manifestPath, { flags: 'a' }).end();

  const recorded = new Set<number>();
  if (existsSync(manifestPath)) {
    for (const line of (await readFile(manifestPath, 'utf8')).split('\n')) {
      if (!line.trim()) continue;
      try { recorded.add(Number((JSON.parse(line) as ManifestRow).asset_id)); } catch { /* partial line */ }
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
  let fallbackCount = 0;
  let originalBytes = 0;
  let convertedBytes = 0;
  let sourceSeconds = 0;
  const startedAt = Date.now();

  async function record(row: ManifestRow): Promise<void> {
    await appendFile(manifestPath, `${JSON.stringify(row)}\n`, 'utf8');
    recorded.add(row.asset_id);
    done += 1;
    if (row.status === 'READY') {
      originalBytes += row.original_bytes;
      convertedBytes += row.converted_bytes;
      sourceSeconds += row.duration_seconds;
      if (row.fallback) fallbackCount += 1;
    } else failed += 1;
    if (done % 25 === 0 || done === selected.length) {
      const elapsed = (Date.now() - startedAt) / 1000;
      const rate = sourceSeconds > 0 ? sourceSeconds / elapsed : 0;
      const remaining = Math.max(0, selected.length - done);
      const etaSeconds = rate > 0 && done > 0 ? (remaining * (sourceSeconds / done)) / rate : 0;
      const progress = {
        done, total: selected.length, skipped, failed, fallbackCount,
        originalBytes, convertedBytes,
        savedPercent: originalBytes ? Math.round((1 - convertedBytes / originalBytes) * 1000) / 10 : 0,
        encodeRealtimeRatio: Math.round(rate * 100) / 100,
        etaHours: Math.round((etaSeconds / 3600) * 10) / 10,
      };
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
          engine: requestedEngine,
          original_bytes: 0, converted_bytes: statSync(output).size,
          source_width: 0, source_height: 0, output_width: 0, output_height: 0,
          duration_seconds: 0, status: 'READY', fallback: false,
          converted_at: new Date().toISOString(),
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
      const sourceProbe = await probe(temp);
      let engine = requestedEngine;
      let fellBack = false;
      try {
        await encode(engine, temp, output, sourceProbe);
      } catch (cause) {
        if (engine !== 'qsv') throw cause;
        engine = 'libx265';
        fellBack = true;
        await encode(engine, temp, output, sourceProbe);
      }
      const converted = (await stat(output)).size;
      if (!converted) throw new Error('empty converted file');
      const outputProbe = await probe(output);
      await record({
        asset_id: video.id, owner_id: video.owner_id, source_url: video.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        engine,
        original_bytes: original, converted_bytes: converted,
        source_width: sourceProbe.width, source_height: sourceProbe.height,
        output_width: outputProbe.width, output_height: outputProbe.height,
        duration_seconds: Math.round(sourceProbe.duration * 100) / 100,
        status: 'READY', fallback: fellBack,
        converted_at: new Date().toISOString(),
      });
    } catch (cause) {
      await record({
        asset_id: video.id, owner_id: video.owner_id, source_url: video.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        engine: requestedEngine,
        original_bytes: 0, converted_bytes: 0,
        source_width: 0, source_height: 0, output_width: 0, output_height: 0,
        duration_seconds: 0, status: 'FAILED', fallback: false,
        error: cause instanceof Error ? cause.message : String(cause),
        converted_at: new Date().toISOString(),
      });
    } finally {
      try { unlinkSync(temp); } catch { /* gone */ }
      try { unlinkSync(`${output}.part`); } catch { /* gone */ }
    }
  }

  console.log(JSON.stringify({
    engine: requestedEngine, selected: selected.length, concurrency,
    output: path.relative(root, outRoot).replaceAll('\\', '/'),
    maxDimension: MAX_DIMENSION, quality: requestedEngine === 'qsv' ? QSV_QUALITY : X265_CRF,
  }));
  await pool(selected, concurrency, handleVideo);

  const summary = {
    engine: requestedEngine, done, total: selected.length, skipped, failed, fallbackCount,
    originalBytes, convertedBytes,
    savedBytes: Math.max(0, originalBytes - convertedBytes),
    savedPercent: originalBytes ? Math.round((1 - convertedBytes / originalBytes) * 1000) / 10 : 0,
  };
  await writeFile(progressPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(summary));
}

await main();
