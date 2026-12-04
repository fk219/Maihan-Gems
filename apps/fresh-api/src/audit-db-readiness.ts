/**
 * Read-only database readiness audit for the storefront.
 *
 * Reports applied migrations, every fresh table with its exact row count and
 * on-disk size, and groups empty tables so missing seed/reference data is
 * visible instead of inferred.
 *
 * Usage: tsx src/audit-db-readiness.ts [--json path]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const migrations = await client.query(
      `SELECT version, applied_at FROM fresh.schema_migrations ORDER BY version`,
    );

    const tables = await client.query(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = 'fresh' AND table_type = 'BASE TABLE'
        ORDER BY table_name`,
    );

    const rows: Array<{ table: string; rows: number; bytes: number }> = [];
    for (const { table_name } of tables.rows as Array<{ table_name: string }>) {
      const safe = `"${table_name.replaceAll('"', '""')}"`;
      const count = await client.query(`SELECT count(*)::int AS n FROM fresh.${safe}`);
      const size = await client.query(
        `SELECT pg_total_relation_size(format('fresh.%I', $1::text))::bigint AS bytes`,
        [table_name],
      );
      rows.push({
        table: table_name,
        rows: Number(count.rows[0]!.n),
        bytes: Number(size.rows[0]!.bytes),
      });
    }

    const empty = rows.filter((r) => r.rows === 0).map((r) => r.table);
    const nonEmpty = rows.filter((r) => r.rows > 0);
    const report = {
      applied_migrations: migrations.rows.map((r) => String(r.version)),
      tables: rows.length,
      non_empty_tables: nonEmpty.length,
      empty_tables: empty.length,
      empty,
      rows: nonEmpty.sort((a, b) => b.rows - a.rows || a.table.localeCompare(b.table)),
    };

    console.log(JSON.stringify(report, null, 2));

    const out = arg('--json');
    if (out) {
      const target = path.resolve(process.cwd(), out);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    }
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
