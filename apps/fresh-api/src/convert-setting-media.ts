/**
 * Convert the restored setting images to WebP and stage them for R2.
 *
 * Source: fresh.assets where owner_kind='setting' AND kind='IMAGE'
 * Output: var/media/converted/settings/{asset_id}.webp
 * Manifest: var/imports/settings-media/manifest.jsonl
 *
 * Resumable: a non-empty output is reused and only recorded once.
 *
 * Usage: tsx src/convert-setting-media.ts [--limit N] [--concurrency N]
 */
import { createWriteStream, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { appendFile, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import https from 'node:https';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pg from 'pg';

const execFileAsync = promisify(execFile);

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface AssetRow {
  id: number;
  owner_id: number;
  url: string;
}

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
const outRoot = path.join(root, 'var/media/converted/settings');
const batchRoot = path.join(root, 'var/imports/settings-media');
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

const agent = new https.Agent({ keepAlive: true, maxSockets: 32 });

function downloadOnce(rawUrl: string, destination: string, redirects = 0): Promise<number> {
  const url = rawUrl.replaceAll('&amp;', '&');
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      agent,
      timeout: 60_000,
      headers: {
        'user-agent': UA,
        accept: 'image/avif,image/webp,image/jpeg,image/*,*/*;q=0.8',
      },
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location && redirects < 3) {
        res.resume();
        resolve(downloadOnce(new URL(res.headers.location, url).toString(), destination, redirects + 1));
        return;
      }
      if (status !== 200) {
        res.resume();
        reject(new Error(`HTTP ${status}`));
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const bytes = Buffer.concat(chunks);
        if (!bytes.length) {
          reject(new Error('empty response'));
          return;
        }
        writeFile(destination, bytes).then(() => resolve(bytes.length)).catch(reject);
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

async function download(url: string, destination: string): Promise<number> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await downloadOnce(url, destination);
    } catch (cause) {
      lastError = cause;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function convert(source: string, output: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
    '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6',
    '-f', 'webp', output,
  ], { maxBuffer: 8 * 1024 * 1024 });
}

async function main(): Promise<void> {
  const limit = Number(arg('--limit') ?? 0);
  const concurrency = Math.max(1, Number(arg('--concurrency') ?? 12));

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
  let assets: AssetRow[];
  try {
    const { rows } = await client.query(
      `SELECT id, owner_id, url
         FROM fresh.assets
        WHERE owner_kind = 'setting' AND kind = 'IMAGE'
        ORDER BY id`,
    );
    assets = (rows as Array<{ id: string; owner_id: string; url: string }>).map((row) => ({
      id: Number(row.id), owner_id: Number(row.owner_id), url: String(row.url),
    }));
  } finally {
    await client.end().catch(() => {});
  }
  const selected = limit > 0 ? assets.slice(0, limit) : assets;
  if (!selected.length) fail('no setting image assets selected');

  let done = 0;
  let skipped = 0;
  let failed = 0;
  let originalBytes = 0;
  let convertedBytes = 0;
  const startedAt = Date.now();

  async function record(row: ManifestRow): Promise<void> {
    await appendFile(manifestPath, `${JSON.stringify(row)}\n`, 'utf8');
    recorded.add(row.asset_id);
    done += 1;
    if (row.status === 'READY') {
      originalBytes += row.original_bytes;
      convertedBytes += row.converted_bytes;
    } else failed += 1;
    if (done % 100 === 0 || done === selected.length) {
      const elapsed = (Date.now() - startedAt) / 1000;
      const rate = done / Math.max(1, elapsed);
      const progress = {
        done, total: selected.length, skipped, failed, originalBytes, convertedBytes,
        filesPerSecond: Math.round(rate * 10) / 10,
        etaMinutes: rate > 0 ? Math.round(((selected.length - done) / rate) / 60) : null,
      };
      await writeFile(progressPath, `${JSON.stringify(progress, null, 2)}\n`, 'utf8');
      console.log(JSON.stringify(progress));
    }
  }

  async function convertAsset(asset: AssetRow): Promise<void> {
    const output = path.join(outRoot, `${asset.id}.webp`);
    if (existsSync(output) && statSync(output).size > 0) {
      skipped += 1;
      if (!recorded.has(asset.id)) {
        await record({
          asset_id: asset.id, owner_id: asset.owner_id, source_url: asset.url,
          output: path.relative(root, output).replaceAll('\\', '/'),
          original_bytes: 0, converted_bytes: statSync(output).size,
          status: 'READY', converted_at: new Date().toISOString(),
        });
      } else {
        done += 1;
      }
      return;
    }

    const temp = path.join(tmpRoot, `${asset.id}.src`);
    try {
      const original = await download(asset.url, temp);
      const partial = `${output}.part`;
      await convert(temp, partial);
      const converted = (await stat(partial)).size;
      if (!converted) throw new Error('empty converted file');
      await rename(partial, output);
      await record({
        asset_id: asset.id, owner_id: asset.owner_id, source_url: asset.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        original_bytes: original, converted_bytes: converted,
        status: 'READY', converted_at: new Date().toISOString(),
      });
    } catch (cause) {
      await record({
        asset_id: asset.id, owner_id: asset.owner_id, source_url: asset.url,
        output: path.relative(root, output).replaceAll('\\', '/'),
        original_bytes: 0, converted_bytes: 0, status: 'FAILED',
        error: cause instanceof Error ? cause.message : String(cause),
        converted_at: new Date().toISOString(),
      });
    } finally {
      try { unlinkSync(temp); } catch { /* gone */ }
      try { unlinkSync(`${output}.part`); } catch { /* gone */ }
    }
  }

  console.log(JSON.stringify({
    selected: selected.length, concurrency,
    output: path.relative(root, outRoot).replaceAll('\\', '/'),
  }));
  await pool(selected, concurrency, convertAsset);

  const summary = {
    done, total: selected.length, skipped, failed, originalBytes, convertedBytes,
    savedBytes: Math.max(0, originalBytes - convertedBytes),
    savedPercent: originalBytes ? Math.round((1 - convertedBytes / originalBytes) * 1000) / 10 : 0,
  };
  await writeFile(progressPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(summary));
}

await main();
