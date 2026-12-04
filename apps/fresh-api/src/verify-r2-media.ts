/**
 * Verify the R2 media cutover.
 *
 * Checks that every image/video asset points at the configured origin, samples
 * objects over HTTP for status/content-type/cache headers, and fails when a row
 * still points elsewhere or a sampled object is not publicly readable.
 *
 * Usage: tsx src/verify-r2-media.ts --base https://pub-xxxx.r2.dev [--samples 12]
 */
import pg from 'pg';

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
  const samples = Math.max(1, Math.min(50, Number(arg('--samples') ?? 12)));

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const counts = await client.query(
      `SELECT kind,
              count(*)::int AS total,
              count(*) FILTER (WHERE url LIKE $1)::int AS on_r2,
              count(*) FILTER (WHERE role = 'PRIMARY' AND kind = 'IMAGE')::int AS primary_images
         FROM fresh.assets
        GROUP BY kind
        ORDER BY kind`,
      [`${base}/%`],
    );

    const leftovers = await client.query(
      `SELECT count(*)::int AS n
         FROM fresh.assets
        WHERE kind IN ('IMAGE','VIDEO') AND url NOT LIKE $1`,
      [`${base}/%`],
    );

    const sample = await client.query(
      `SELECT id, kind, role, url
         FROM fresh.assets
        WHERE kind IN ('IMAGE','VIDEO')
        ORDER BY random()
        LIMIT $1`,
      [samples],
    );

    const checks: Array<Record<string, unknown>> = [];
    for (const row of sample.rows as Array<{ id: string; kind: 'IMAGE' | 'VIDEO'; role: string; url: string }>) {
      const expectedType = row.kind === 'IMAGE' ? 'image/webp' : 'video/mp4';
      try {
        const res = await fetch(row.url, { method: 'HEAD', signal: AbortSignal.timeout(30_000) });
        checks.push({
          id: Number(row.id),
          kind: row.kind,
          role: row.role,
          status: res.status,
          type: res.headers.get('content-type'),
          type_ok: (res.headers.get('content-type') ?? '').startsWith(expectedType),
          length: Number(res.headers.get('content-length') ?? 0),
          cache: res.headers.get('cache-control'),
        });
      } catch (error) {
        checks.push({ id: Number(row.id), kind: row.kind, error: error instanceof Error ? error.message : String(error) });
      }
    }

    const bad = checks.filter((c) => c['error'] || c['status'] !== 200 || c['type_ok'] !== true || Number(c['length']) <= 0);
    const report = {
      base,
      counts: counts.rows,
      leftovers: Number(leftovers.rows[0]!.n),
      sampled: checks.length,
      sample_failures: bad.length,
      checks,
    };
    console.log(JSON.stringify(report, null, 2));

    const totalAssets = (counts.rows as Array<{ total: number }>).reduce((a, r) => a + Number(r.total), 0);
    const onR2 = (counts.rows as Array<{ on_r2: number }>).reduce((a, r) => a + Number(r.on_r2), 0);
    if (leftovers.rows[0]!.n !== 0 || onR2 !== totalAssets || bad.length) process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
