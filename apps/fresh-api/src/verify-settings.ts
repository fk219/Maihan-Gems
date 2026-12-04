/**
 * Verify the imported setting catalogue and the storefront queries that use it.
 *
 * Read-only. Fails when an ACTIVE setting has no price or no PRIMARY image,
 * when an ARCHIVED setting still has media, or when the public list/detail
 * queries do not return the expected shape.
 *
 * Usage: tsx src/verify-settings.ts
 */
import pg from 'pg';
import type { AnyClient } from './db.js';
import { listSettings, settingsByDesign, settingDetailByCode } from './storefront.js';

async function main(): Promise<void> {
  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  const anyClient = client as unknown as AnyClient;
  try {
    const counts = await client.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'ACTIVE')::int AS active,
              count(*) FILTER (WHERE status = 'ARCHIVED')::int AS archived,
              count(DISTINCT design_code)::int AS designs
         FROM fresh.settings`,
    );
    const activeNoPrice = await client.query(
      `SELECT count(*)::int AS n FROM fresh.settings WHERE status = 'ACTIVE' AND (price_amount IS NULL OR price_amount <= 0)`,
    );
    const activeNoPrimary = await client.query(
      `SELECT count(*)::int AS n
         FROM fresh.settings s
        WHERE s.status = 'ACTIVE'
          AND NOT EXISTS (
            SELECT 1 FROM fresh.assets a
             WHERE a.owner_kind = 'setting' AND a.owner_id = s.id AND a.role = 'PRIMARY'
          )`,
    );
    const archivedWithAssets = await client.query(
      `SELECT count(*)::int AS n
         FROM fresh.settings s
        WHERE s.status = 'ARCHIVED'
          AND EXISTS (SELECT 1 FROM fresh.assets a WHERE a.owner_kind = 'setting' AND a.owner_id = s.id)`,
    );
    const assets = await client.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE role = 'PRIMARY')::int AS primary,
              max(n)::int AS max_per_setting
         FROM (
           SELECT role, owner_id, count(*) OVER (PARTITION BY owner_id) AS n
             FROM fresh.assets WHERE owner_kind = 'setting'
         ) x`,
    );
    const history = await client.query(
      `SELECT count(*)::int AS n FROM fresh.price_history WHERE entity_kind = 'setting'`,
    );
    const shapeRows = await client.query(
      `SELECT count(*)::int AS rows, count(DISTINCT setting_id)::int AS settings FROM fresh.setting_compatible_shapes`,
    );

    const list = await listSettings(anyClient, new URLSearchParams({ limit: '3' }));
    const design = await settingsByDesign(anyClient, 'JS1132');
    const coveredDesign = await settingsByDesign(anyClient, 'JS1523');
    const detail = await settingDetailByCode(anyClient, 'JS1132R14');

    const report = {
      settings: counts.rows[0],
      active_without_price: activeNoPrice.rows[0].n,
      active_without_primary_image: activeNoPrimary.rows[0].n,
      archived_with_assets: archivedWithAssets.rows[0].n,
      assets: assets.rows[0],
      price_history: history.rows[0].n,
      setting_shapes: { ...shapeRows.rows[0], covered_design_sample: coveredDesign.compatible_shapes },
      list_settings: { count: list.count, sample: list.items.slice(0, 2) },
      design_variants: { design: 'JS1132', count: design.count, shapes: design.compatible_shapes },
      detail: detail ? { ref: detail.ref, name: detail.name, price: detail.price_amount, variants: detail.variants.length } : null,
    };
    console.log(JSON.stringify(report, null, 2));

    if (
      activeNoPrice.rows[0].n
      || activeNoPrimary.rows[0].n
      || archivedWithAssets.rows[0].n
      || assets.rows[0].max_per_setting > 10
      || !detail
      || design.count === 0
      || list.count === 0
    ) {
      process.exitCode = 1;
    }
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
