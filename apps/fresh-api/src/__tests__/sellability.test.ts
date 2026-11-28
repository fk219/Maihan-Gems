/**
 * DB-backed sellability checks for the vendor import blockers.
 * Skips cleanly when DATABASE_URL is absent. Every test runs inside a
 * transaction that is rolled back, so the target database is never mutated.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import {
  addGemstoneToCart, addProductToCart, cancelOrder, checkoutCart, getOrCreateCart, payOrder,
} from '../commerce.js';
import { productDetail } from '../storefront.js';
import { mintSetCode } from '../mint.js';

const URL = process.env['DATABASE_URL'];
const describeDb = describe.skipIf(!URL);

if (!URL) {
  describe.skip('catalogue sellability (set DATABASE_URL to run)', () => {
    it('skipped', () => undefined);
  });
}

describeDb('catalogue sellability', () => {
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

  it('sells a loose gemstone through the cart, payment and cancellation', async () => {
    await inRollback(async (c) => {
      const v = await c.query(`SELECT id FROM fresh.gemstone_varieties WHERE code = 'AME' LIMIT 1`);
      const n = suffix();
      const ref = `G-QUA-AME-HQ-${n}`;
      const gem = await c.query(
        `INSERT INTO fresh.gemstones
           (ref, slug, name, variety_id, kind, pieces, weight_ct, price_amount, currency, quantity, status, origin_type)
         VALUES ($1,$2,'Sellability Amethyst',$3,'SINGLE',1,3.500,150,'USD',1,'ACTIVE','NATURAL')
         RETURNING id`,
        [ref, `sellability-amethyst-${n}`, v.rows[0]!.id],
      );

      const cart = await getOrCreateCart(c as never, undefined);
      const view = await addGemstoneToCart(c as never, cart.token, ref);
      expect(view.items).toHaveLength(1);
      expect(view.items[0]).toMatchObject({
        owner_kind: 'gemstone',
        product_id: null,
        configuration_id: null,
        gemstone_id: Number(gem.rows[0]!.id),
        product_ref: ref,
        product_kind: 'GEMSTONE',
        gemstone_ref: ref,
        quantity: 1,
        unit_price: 150,
      });

      const order = await checkoutCart(c as never, cart.token, {
        email: 'sellability-int@test.example',
        shipping_address: { recipient: 'Sellability Tester', line1: '1 Road', city: 'Dubai', postal_code: '00000', country: 'AE' },
      });
      const line = await c.query(
        `SELECT product_id, configuration_id, gemstone_id, code_snapshot
         FROM fresh.order_items WHERE order_id = $1`,
        [order.order_id],
      );
      expect(line.rows[0]).toMatchObject({
        product_id: null,
        configuration_id: null,
        code_snapshot: ref,
      });
      expect(Number(line.rows[0]!.gemstone_id)).toBe(Number(gem.rows[0]!.id));

      await payOrder(c as never, order.order_number);
      const sold = await c.query(`SELECT status FROM fresh.gemstones WHERE id = $1`, [gem.rows[0]!.id]);
      expect(sold.rows[0]!.status).toBe('SOLD');

      await cancelOrder(c as never, order.order_number, 'sellability test', 'admin');
      const restored = await c.query(`SELECT status, quantity FROM fresh.gemstones WHERE id = $1`, [gem.rows[0]!.id]);
      expect(restored.rows[0]).toMatchObject({ status: 'ACTIVE', quantity: 1 });
    });
  });

  it('creates a SET product without a jewellery type and reads its members', async () => {
    await inRollback(async (c) => {
      const n = suffix();
      const ref = `T-BER-AQU-HQ-${n}`;
      const set = await c.query(
        `INSERT INTO fresh.products
           (ref, slug, name, jewellery_type_id, kind, price_amount, currency, status, quantity, set_weight_ct, set_pieces)
         VALUES ($1,$2,'Sellability Aquamarine Set',NULL,'SET',900,'USD','ACTIVE',1,12.500,3)
         RETURNING id`,
        [ref, `sellability-aquamarine-set-${n}`],
      );
      for (const position of [1, 2, 3]) {
        await c.query(
          `INSERT INTO fresh.product_set_members
             (product_id, position, weight_ct, length_mm, width_mm, depth_mm, note)
           VALUES ($1,$2,NULL,$3,$4,$5,'member dimensions only; per-stone weight was not published')`,
          [set.rows[0]!.id, position, 10 + position, 8 + position, 5 + position],
        );
      }

      const detail = await productDetail(c as never, ref);
      expect(detail).not.toBeNull();
      expect(detail).toMatchObject({ ref, kind: 'SET', jewellery_type: null, set_pieces: 3 });
      expect(Number(detail!.set_weight_ct)).toBe(12.5);
      expect(detail!.set_members).toHaveLength(3);
      expect(detail!.set_members[0]).toMatchObject({ position: 1, weight_ct: null });

      await c.query('SAVEPOINT invalid_set');
      await expect(c.query(
        `INSERT INTO fresh.products (ref, slug, name, jewellery_type_id, kind, currency, status, quantity)
         VALUES ($1,$2,'Invalid SET with jewellery type',(SELECT id FROM fresh.jewellery_types LIMIT 1),'SET','USD','ACTIVE',1)`,
        [`T-BAD-${n}`, `invalid-set-${n}`],
      )).rejects.toThrow();
      await c.query('ROLLBACK TO SAVEPOINT invalid_set');

      const cart = await getOrCreateCart(c as never, undefined);
      const view = await addProductToCart(c as never, cart.token, ref, 5);
      expect(view.items[0]).toMatchObject({ product_kind: 'SET', quantity: 1 });
    });
  });

  it('allows pair stone rows without per-stone weights and a certificate without a number', async () => {
    await inRollback(async (c) => {
      const v = await c.query(`SELECT id FROM fresh.gemstone_varieties WHERE code = 'AQU' LIMIT 1`);
      const n = suffix();
      const ref = `P-BER-AQU-HQ-${n}`;
      const pair = await c.query(
        `INSERT INTO fresh.gemstones
           (ref, slug, name, variety_id, kind, pieces, weight_ct, currency, quantity, status, origin_type)
         VALUES ($1,$2,'Sellability Aquamarine Pair',$3,'PAIR',2,7.400,'USD',1,'ACTIVE','NATURAL')
         RETURNING id`,
        [ref, `sellability-aquamarine-pair-${n}`, v.rows[0]!.id],
      );
      for (const position of [1, 2]) {
        await c.query(
          `INSERT INTO fresh.gemstone_stones (gemstone_id, position, weight_ct, length_mm, width_mm, depth_mm)
           VALUES ($1,$2,NULL,$3,$4,$5)`,
          [pair.rows[0]!.id, position, 11 + position, 9 + position, 6 + position],
        );
      }
      const stones = await c.query(`SELECT weight_ct FROM fresh.gemstone_stones WHERE gemstone_id = $1`, [pair.rows[0]!.id]);
      expect(stones.rows).toHaveLength(2);
      expect(stones.rows.every((r) => r.weight_ct == null)).toBe(true);

      await c.query(
        `INSERT INTO fresh.certificates (owner_kind, owner_id, agency, cert_no, url)
         VALUES ('gemstone',$1,'GRS',NULL,'https://example.test/certificate.jpg')`,
        [pair.rows[0]!.id],
      );
      await c.query('SAVEPOINT empty_certificate');
      await expect(c.query(
        `INSERT INTO fresh.certificates (owner_kind, owner_id, agency, cert_no, url)
         VALUES ('gemstone',$1,'GRS',NULL,NULL)`,
        [pair.rows[0]!.id],
      )).rejects.toThrow();
      await c.query('ROLLBACK TO SAVEPOINT empty_certificate');
    });
  });

  it('mints a set code in the T-family-variety-vendor sequence', async () => {
    await inRollback(async (c) => {
      const ref = await mintSetCode(c as never, 'BER', 'AQU', 'HQ');
      expect(ref).toMatch(/^T-BER-AQU-HQ-\d{5}$/);
    });
  });
});
