/**
 * Storefront detail lookups by slug.
 *
 * Regression cover for the 2026-12-05 wiring fix: the public detail routes
 * accepted only semantic refs, so every storefront PDP requested by slug got a
 * 404. Gemstone detail also failed to select `id`, which silently emptied its
 * media/stones/treatments lookups. Every test runs inside a rollback.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { gemstoneDetail, productDetail, settingDetailByCode } from '../storefront.js';

const URL = process.env['DATABASE_URL'];
const describeDb = describe.skipIf(!URL);

if (!URL) {
  describe.skip('storefront slug lookups (set DATABASE_URL to run)', () => {
    it('skipped', () => undefined);
  });
}

describeDb('storefront slug lookups', () => {
  const client = new pg.Client({ connectionString: URL });

  beforeAll(async () => {
    await client.connect();
  });

  afterAll(async () => {
    await client.end();
  });

  async function inRollback(fn: (c: pg.Client) => Promise<void>): Promise<void> {
    await client.query('BEGIN');
    try {
      await fn(client);
    } finally {
      await client.query('ROLLBACK');
    }
  }

  const suffix = (): string => String(Math.floor(100000 + Math.random() * 899999));

  it('resolves a gemstone by slug and loads its media', async () => {
    await inRollback(async (c) => {
      const v = await c.query(`SELECT id FROM fresh.gemstone_varieties WHERE code = 'AQU' LIMIT 1`);
      const n = suffix();
      const ref = `G-QUA-AQU-HQ-${n}`;
      const slug = `lookup-aquamarine-${n}`;
      const gem = await c.query(
        `INSERT INTO fresh.gemstones
           (ref, slug, name, variety_id, kind, pieces, weight_ct, price_amount, currency, quantity, status, origin_type)
         VALUES ($1,$2,'Lookup Aquamarine',$3,'SINGLE',1,2.100,200,'USD',1,'ACTIVE','NATURAL')
         RETURNING id`,
        [ref, slug, v.rows[0]!.id],
      );
      await c.query(
        `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position)
         VALUES ('gemstone',$1,'PRIMARY','https://example.test/lookup.webp',0)`,
        [gem.rows[0]!.id],
      );

      const detail = await gemstoneDetail(c as never, slug);
      expect(detail).not.toBeNull();
      expect(detail).toMatchObject({ ref, slug });
      expect(detail!.media).toHaveLength(1);
      expect(detail!.media[0]).toMatchObject({ role: 'PRIMARY' });
    });
  });

  it('resolves a product by slug and loads its media', async () => {
    await inRollback(async (c) => {
      const n = suffix();
      const ref = `J-BER-AQU-HQ-${n}`;
      const slug = `lookup-ring-${n}`;
      const product = await c.query(
        `INSERT INTO fresh.products
           (ref, slug, name, jewellery_type_id, kind, price_amount, currency, status, quantity)
         VALUES ($1,$2,'Lookup Ring',(SELECT id FROM fresh.jewellery_types ORDER BY id LIMIT 1),'READY_MADE',1200,'USD','ACTIVE',1)
         RETURNING id`,
        [ref, slug],
      );
      await c.query(
        `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position)
         VALUES ('product',$1,'PRIMARY','https://example.test/ring.webp',0)`,
        [product.rows[0]!.id],
      );

      const detail = await productDetail(c as never, slug);
      expect(detail).not.toBeNull();
      expect(detail).toMatchObject({ ref, slug });
      expect(detail!.media).toHaveLength(1);
    });
  });

  it('resolves a setting by slug, keeps the requested metal first and loads its image', async () => {
    await inRollback(async (c) => {
      const n = suffix();
      const design = `HQ${n}`;
      const type = await c.query(`SELECT id FROM fresh.jewellery_types WHERE code = 'RING' LIMIT 1`);
      const metals = await c.query(`SELECT id, code FROM fresh.metals ORDER BY sort LIMIT 2`);
      const first = await c.query(
        `INSERT INTO fresh.settings
           (ref, slug, sku, name, design_code, jewellery_type_id, metal_id, price_amount, currency, status)
         VALUES ($1,$2,$3,'Lookup Setting A',$4,$5,$6,500,'USD','ACTIVE') RETURNING id`,
        [`HQ-A-${n}`, `lookup-setting-a-${n}`, `HQA${n}`, design, type.rows[0]!.id, metals.rows[0]!.id],
      );
      const second = await c.query(
        `INSERT INTO fresh.settings
           (ref, slug, sku, name, design_code, jewellery_type_id, metal_id, price_amount, currency, status)
         VALUES ($1,$2,$3,'Lookup Setting B',$4,$5,$6,800,'USD','ACTIVE') RETURNING id`,
        [`HQ-B-${n}`, `lookup-setting-b-${n}`, `HQB${n}`, design, type.rows[0]!.id, metals.rows[1]!.id],
      );
      await c.query(
        `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position)
         VALUES ('setting',$1,'PRIMARY','https://example.test/setting.webp',0)`,
        [second.rows[0]!.id],
      );

      const detail = await settingDetailByCode(c as never, `lookup-setting-b-${n}`);
      expect(detail).not.toBeNull();
      expect(detail!.ref).toBe(`HQ-B-${n}`);
      expect(detail!.items[0]!.ref).toBe(`HQ-B-${n}`);
      expect(detail!.primary_image).toBe('https://example.test/setting.webp');
      expect(detail!.variants.length).toBeGreaterThanOrEqual(2);
      expect(first.rows[0]!.id).toBeTruthy();
    });
  });
});
