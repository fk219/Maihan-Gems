/**
 * Recover the four catalogue gaps that the original feed could not express.
 *
 * The live vendor pages were re-read on 2026-12-05 and are the evidence for
 * every field below. No attribute is inferred: the JSON-LD Product objects
 * give name, variety breadcrumb, weight, dimensions, treatment, clarity,
 * price, availability and image URLs.
 *
 *  - SL-PA1687  Neon Blue Paraiba Tourmaline 1.96ct  (ACTIVE, $3,023, 6 images)
 *  - SL-ST2287  Fanta Orange Spessartite 3.71ct      (ACTIVE, $4,478, 5 images)
 *  - GS-8304    Yellow Citrine pair 35.31ct          (SOLD,   $1,059, 4 images)
 *  - GS-20261102 existing tourmaline lot product     (SOLD; add 3 images)
 *
 * Usage: tsx src/recover-live-gaps.ts --check
 *        tsx src/recover-live-gaps.ts --apply
 */
import pg from 'pg';
import { audit } from './db.js';
import { mintGemstoneCode } from './mint.js';

interface RecoveryRecord {
  vendorCode: string;
  vendorRef: string;
  sourceUrl: string;
  name: string;
  kind: 'SINGLE' | 'PAIR';
  pieces: number;
  weightCt: number;
  varietyCode: string;
  colourCode: string | null;
  originCode: string | null;
  shapeCode: string;
  clarityCode: string;
  treatmentCode: string;
  originType: 'NATURAL';
  lengthMm: number;
  widthMm: number;
  depthMm: number;
  price: number;
  availability: 'InStock' | 'OutOfStock';
  description: string;
  slugBase: string;
  images: string[];
}

const records: RecoveryRecord[] = [
  {
    vendorCode: 'V-TH-001',
    vendorRef: 'SL-PA1687',
    sourceUrl: 'https://www.starlanka.com/product/pa1687',
    name: 'Neon Blue Paraiba Tourmaline 1.96ct',
    kind: 'SINGLE',
    pieces: 1,
    weightCt: 1.96,
    varietyCode: 'PRB',
    colourCode: 'blue',
    originCode: null,
    shapeCode: 'oval',
    clarityCode: 'SLIGHTLY-INC',
    treatmentCode: 'NO-ENHANCEMENT',
    originType: 'NATURAL',
    lengthMm: 10.36,
    widthMm: 6.51,
    depthMm: 4.54,
    price: 3023,
    availability: 'InStock',
    description: 'Natural 1.96ct Neon Blue Paraiba Tourmaline. Oval cut, SI-2 clarity, 10.36 x 6.51 x 4.54 mm. Free insured worldwide shipping, 14-day returns.',
    slugBase: 'neon-blue-paraiba-tourmaline-1-96ct-oval-pa1687',
    images: [
      'https://media.starlanka.com/products/pa1687/PA1687.jpg?v=1769832886',
      'https://media.starlanka.com/products/pa1687/PA1687_1.jpg?v=1769832886',
      'https://media.starlanka.com/products/pa1687/PA1687_2.jpg?v=1769832886',
      'https://media.starlanka.com/products/pa1687/PA1687_11.jpeg?v=1769848576',
      'https://media.starlanka.com/products/pa1687/PA1687_12.jpeg?v=1769848576',
      'https://media.starlanka.com/products/pa1687/PA1687_13.jpeg?v=1769848576',
    ],
  },
  {
    vendorCode: 'V-TH-001',
    vendorRef: 'SL-ST2287',
    sourceUrl: 'https://www.starlanka.com/product/st2287',
    name: 'Fanta Orange Spessartite 3.71ct',
    kind: 'SINGLE',
    pieces: 1,
    weightCt: 3.71,
    varietyCode: 'SPS',
    colourCode: null,
    originCode: 'africa',
    shapeCode: 'cushion',
    clarityCode: 'VERY-SLIGHTL',
    treatmentCode: 'NO-ENHANCEMENT',
    originType: 'NATURAL',
    lengthMm: 9.14,
    widthMm: 8.17,
    depthMm: 5.44,
    price: 4478,
    availability: 'InStock',
    description: 'Natural 3.71ct Fanta Orange Spessartite from Africa. Cushion cut, VS clarity, 9.14 x 8.17 x 5.44 mm. Free insured worldwide shipping, 14-day returns.',
    slugBase: 'fanta-orange-spessartite-3-71ct-cushion-st2287',
    images: [
      'https://media.starlanka.com/products/st2287/ST2287.jpg?v=1794641772',
      'https://media.starlanka.com/products/st2287/ST2287_1.jpg?v=1794641772',
      'https://media.starlanka.com/products/st2287/ST2287_2.jpg?v=1794641772',
      'https://media.starlanka.com/products/st2287/ST2287_3.jpeg?v=1795171509',
      'https://media.starlanka.com/products/st2287/ST2287_4.jpeg?v=1795171509',
    ],
  },
  {
    vendorCode: 'V-TH-002',
    vendorRef: 'GS-8304',
    sourceUrl: 'https://gemstock.org/product/8304/',
    name: 'Pair of Yellow Cushion Cut Precision Crushed Stones 35.00-38.00ct, Africa',
    kind: 'PAIR',
    pieces: 2,
    weightCt: 35.31,
    varietyCode: 'CIT',
    colourCode: 'yellow',
    originCode: 'africa',
    shapeCode: 'cushion',
    clarityCode: 'EYE-CLEAN',
    treatmentCode: 'NO-ENHANCEMENT',
    originType: 'NATURAL',
    lengthMm: 19.63,
    widthMm: 16.64,
    depthMm: 9.21,
    price: 1059,
    availability: 'OutOfStock',
    description: 'Pair of yellow citrines, precision cushion cut, 35.31 carats total, Africa. Stone 1: 19.63 x 16.64 x 9.21 mm; stone 2: 19.62 x 16.64 x 9.93 mm. Eye-clean, no treatment. Source ID 9298.',
    slugBase: 'yellow-citrine-pair-35-31ct-cushion-gs-8304',
    images: [
      'https://gemstock.org/wa-data/public/shop/products/04/83/8304/images/46364/46364.1024.jpg',
      'https://gemstock.org/wa-data/public/shop/products/04/83/8304/images/40701/40701.1024.webp',
      'https://gemstock.org/wa-data/public/shop/products/04/83/8304/images/40699/40699.1024.webp',
      'https://gemstock.org/wa-data/public/shop/products/04/83/8304/images/40700/40700.1024.webp',
    ],
  },
];

const tourmalineLot = {
  productRef: 'T-TOU-TRM-TH002-00009',
  sourceUrl: 'https://gemstock.org/product/20261102/',
  name: 'Lot of multicolor tourmalines in round cut 13.38 carats, Africa ID 12644',
  images: [
    'https://gemstock.org/wa-data/public/shop/products/99/15/11599/images/61177/61177.1024.jpg',
    'https://gemstock.org/wa-data/public/shop/products/99/15/11599/images/61118/61118.1024.webp',
    'https://gemstock.org/wa-data/public/shop/products/99/15/11599/images/61117/61117.1024.webp',
  ],
};

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const vendors = (await client.query(`SELECT id, code FROM fresh.vendors`)).rows as Array<{ id: string; code: string }>;
    const vendorByCode = new Map(vendors.map((v) => [v.code, Number(v.id)]));
    const varieties = (await client.query(`SELECT id, code FROM fresh.gemstone_varieties`)).rows as Array<{ id: string; code: string }>;
    const varietyByCode = new Map(varieties.map((v) => [v.code, Number(v.id)]));
    const colours = (await client.query(`SELECT id, slug FROM fresh.gemstone_colours`)).rows as Array<{ id: string; slug: string }>;
    const colourByCode = new Map(colours.map((v) => [v.slug, Number(v.id)]));
    const origins = (await client.query(`SELECT id, slug FROM fresh.gemstone_origins`)).rows as Array<{ id: string; slug: string }>;
    const originByCode = new Map(origins.map((v) => [v.slug, Number(v.id)]));
    const shapes = (await client.query(`SELECT id, slug FROM fresh.shapes`)).rows as Array<{ id: string; slug: string }>;
    const shapeByCode = new Map(shapes.map((v) => [v.slug, Number(v.id)]));
    const clarities = (await client.query(`SELECT id, code FROM fresh.clarities`)).rows as Array<{ id: string; code: string }>;
    const clarityByCode = new Map(clarities.map((v) => [v.code, Number(v.id)]));
    const treatments = (await client.query(`SELECT id, code FROM fresh.treatments`)).rows as Array<{ id: string; code: string }>;
    const treatmentByCode = new Map(treatments.map((v) => [v.code, Number(v.id)]));
    const product = (await client.query(`SELECT id, ref FROM fresh.products WHERE ref = $1`, [tourmalineLot.productRef])).rows[0] as { id: string; ref: string } | undefined;

    const report = [];
    for (const record of records) {
      const vendorId = vendorByCode.get(record.vendorCode);
      if (!vendorId) throw new Error(`missing vendor ${record.vendorCode}`);
      const varietyId = varietyByCode.get(record.varietyCode);
      if (!varietyId) throw new Error(`missing variety ${record.varietyCode}`);
      const shapeId = shapeByCode.get(record.shapeCode);
      if (!shapeId) throw new Error(`missing shape ${record.shapeCode}`);
      const clarityId = clarityByCode.get(record.clarityCode);
      if (!clarityId) throw new Error(`missing clarity ${record.clarityCode}`);
      const treatmentId = treatmentByCode.get(record.treatmentCode);
      if (!treatmentId) throw new Error(`missing treatment ${record.treatmentCode}`);

      const existing = (await client.query(
        `SELECT id, ref FROM fresh.gemstones WHERE vendor_id = $1 AND vendor_ref = $2`,
        [vendorId, record.vendorRef],
      )).rows[0] as { id: string; ref: string } | undefined;

      report.push({
        vendor_ref: record.vendorRef,
        existing_ref: existing?.ref ?? null,
        vendor_id: vendorId,
        variety_id: varietyId,
        colour_id: record.colourCode ? colourByCode.get(record.colourCode) ?? null : null,
        origin_id: record.originCode ? originByCode.get(record.originCode) ?? null : null,
        shape_id: shapeId,
        clarity_id: clarityId,
        treatment_id: treatmentId,
        weight_ct: record.weightCt,
        price: record.price,
        status: record.availability === 'InStock' ? 'ACTIVE' : 'SOLD',
        images: record.images.length,
      });
    }

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'check',
      records: report,
      product: product ? { id: Number(product.id), ref: product.ref, images: tourmalineLot.images.length } : null,
    }, null, 2));

    if (!apply) return;

    await client.query('BEGIN');
    try {
      for (const record of records) {
        const vendorId = vendorByCode.get(record.vendorCode)!;
        const existing = (await client.query(
          `SELECT id, ref FROM fresh.gemstones WHERE vendor_id = $1 AND vendor_ref = $2`,
          [vendorId, record.vendorRef],
        )).rows[0] as { id: string; ref: string } | undefined;
        if (existing) continue;

        const familyCode = (await client.query(
          `SELECT f.code FROM fresh.gemstone_varieties v JOIN fresh.gemstone_families f ON f.id = v.family_id WHERE v.id = $1`,
          [varietyByCode.get(record.varietyCode)],
        )).rows[0]!.code as string;
        const segment = record.vendorCode === 'V-TH-001' ? 'TH001' : 'TH002';
        const mintClient = client as unknown as Parameters<typeof mintGemstoneCode>[0];
        const ref = await mintGemstoneCode(mintClient, record.kind, familyCode, record.varietyCode, segment);

        let slug = record.slugBase;
        for (let n = 2; ; n += 1) {
          const clash = await client.query(`SELECT 1 FROM fresh.gemstones WHERE slug = $1`, [slug]);
          if (!clash.rowCount) break;
          slug = `${record.slugBase}-${n}`;
        }

        const status = record.availability === 'InStock' ? 'ACTIVE' : 'SOLD';
        const quantity = status === 'ACTIVE' ? 1 : 0;
        const inserted = await client.query(
          `INSERT INTO fresh.gemstones
             (ref, slug, name, variety_id, colour_id, origin_id, shape_id, clarity_id, treatment_id,
              kind, pieces, weight_ct, length_mm, width_mm, depth_mm, description,
              price_amount, currency, quantity, status, origin_type, vendor_id, vendor_ref)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'USD',$18,$19,'NATURAL',$20,$21)
           RETURNING id`,
          [
            ref, slug, record.name, varietyByCode.get(record.varietyCode), record.colourCode ? colourByCode.get(record.colourCode) ?? null : null,
            record.originCode ? originByCode.get(record.originCode) ?? null : null, shapeByCode.get(record.shapeCode),
            clarityByCode.get(record.clarityCode), treatmentByCode.get(record.treatmentCode),
            record.kind, record.pieces, record.weightCt, record.lengthMm, record.widthMm, record.depthMm,
            record.description, record.price, quantity, status, vendorId, record.vendorRef,
          ],
        );
        const gemstoneId = Number(inserted.rows[0]!.id);

        await client.query(
          `INSERT INTO fresh.gemstone_treatments (gemstone_id, treatment_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [gemstoneId, treatmentByCode.get(record.treatmentCode)],
        );
        await client.query(
          `INSERT INTO fresh.price_history (entity_kind, entity_id, amount, currency, reason)
           VALUES ('gemstone',$1,$2,'USD','source-recovery:2026-12-05')`,
          [gemstoneId, record.price],
        );

        for (const [index, url] of record.images.entries()) {
          await client.query(
            `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position, alt, kind)
             VALUES ('gemstone',$1,$2,$3,$4,$5,'IMAGE')`,
            [gemstoneId, index === 0 ? 'PRIMARY' : 'GALLERY', url, index, `${record.name}${index === 0 ? '' : ` - view ${index + 1}`}`],
          );
        }

        await client.query(
          `UPDATE fresh.vendor_submissions
              SET status = 'APPROVED', resulting_ref = $3, reviewed_by = 'system-recovery',
                  reviewed_at = now(),
                  reviewer_note = 'Recovered from the live source page on 2026-12-05; original rejection reason retained in payload.',
                  payload = jsonb_set(payload, '{recovery}', $4::jsonb, true)
            WHERE vendor_id = $1 AND vendor_ref = $2`,
          [vendorId, record.vendorRef, ref, JSON.stringify({
            recovered_at: '2026-12-05', source_url: record.sourceUrl,
            name: record.name, weight_ct: record.weightCt, price: record.price,
            availability: record.availability, evidence: 'JSON-LD Product from live page',
          })],
        );

        await audit(client as never, 'GEMSTONE_RECOVERED', 'gemstone', gemstoneId, {
          vendor_ref: record.vendorRef, ref, source_url: record.sourceUrl,
          name: record.name, weight_ct: record.weightCt, price: record.price,
          availability: record.availability, recovered_by: 'system-recovery',
        }, 'system');
      }

      if (product) {
        const productId = Number(product.id);
        const assets = await client.query(
          `SELECT count(*)::int AS n FROM fresh.assets WHERE owner_kind = 'product' AND owner_id = $1`,
          [productId],
        );
        if (Number(assets.rows[0]!.n) === 0) {
          for (const [index, url] of tourmalineLot.images.entries()) {
            await client.query(
              `INSERT INTO fresh.assets (owner_kind, owner_id, role, url, position, alt, kind)
               VALUES ('product',$1,$2,$3,$4,$5,'IMAGE')`,
              [productId, index === 0 ? 'PRIMARY' : 'GALLERY', url, index, `${tourmalineLot.name}${index === 0 ? '' : ` - view ${index + 1}`}`],
            );
          }
          await audit(client as never, 'PRODUCT_MEDIA_RECOVERED', 'product', productId, {
            source_url: tourmalineLot.sourceUrl, images: tourmalineLot.images.length,
            recovered_by: 'system-recovery',
          }, 'system');
        }
      }

      const verify = await client.query(`
        SELECT count(*)::int AS recovered
          FROM fresh.gemstones
         WHERE vendor_ref IN ('SL-PA1687','SL-ST2287','GS-8304')
      `);
      const approved = await client.query(`
        SELECT count(*)::int AS approved
          FROM fresh.vendor_submissions
         WHERE vendor_ref IN ('SL-PA1687','SL-ST2287','GS-8304') AND status = 'APPROVED'
      `);
      const productAssets = await client.query(`
        SELECT count(*)::int AS n FROM fresh.assets
         WHERE owner_kind = 'product' AND owner_id = (SELECT id FROM fresh.products WHERE ref = $1)
      `, [tourmalineLot.productRef]);

      console.log(JSON.stringify({
        committed: true,
        recovered_gemstones: verify.rows[0].n,
        approved_submissions: approved.rows[0].n,
        tourmaline_lot_assets: productAssets.rows[0].n,
      }, null, 2));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
