import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US', userAgent: UA });
const page = await ctx.newPage();

const COLLECTION = 'https://www.tiffany.ae/en-ae/jewellery/shop-by-category/necklaces-pendants.html';

// ---------- home bands ----------
await page.goto('https://www.tiffany.ae/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);
await page.evaluate(async () => {
  for (let y = 0; y < 6000; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); }
  window.scrollTo(0, 0);
});
await page.waitForTimeout(1200);
const shots = [
  ['band-hero', 0], ['band-products', 860], ['band-cat3', 1470], ['band-bleed1', 2000],
  ['band-cat6', 2790], ['band-bleed2', 3130], ['band-two', 3900], ['band-latest', 4560],
];
for (const [name, y] of shots) {
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}-1440.png` });
}

// measure the text bands precisely
const bands = await page.evaluate(() => {
  const out = [];
  const sel = ['.full-width-banner', '.block-products-list', '.product-list-slider-new', '.Category-banner', '.main-banner-wrapper', '.experience-two-banner'];
  document.querySelectorAll(sel.join(',')).forEach((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    out.push({ cls: el.className.toString().slice(0, 70), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y + scrollY), x: Math.round(r.x), pad: cs.padding, margin: cs.margin });
  });
  // heading blocks inside bands
  const heads = [];
  document.querySelectorAll('.main-banner-wrapper h2, .main-banner-wrapper h3, .main-banner-wrapper p, .main-banner-wrapper a, .Category-banner h2, .Category-banner h3, .experience-two-banner h2, .experience-two-banner p, .experience-two-banner a').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 20) return;
    const cs = getComputedStyle(el);
    heads.push({ tag: el.tagName, cls: el.className.toString().slice(0, 50), txt: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), fs: parseFloat(cs.fontSize), fw: cs.fontWeight, lh: cs.lineHeight, ls: cs.letterSpacing, y: Math.round(r.y + scrollY), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, bg: cs.backgroundColor, pad: cs.padding, border: cs.border });
  });
  return { bands: out, heads };
});
fs.writeFileSync(`${OUT}/bands-1440.json`, JSON.stringify(bands, null, 2));

// product tile typography from the slider
const tileType = await page.evaluate(() => {
  const tiles = Array.from(document.querySelectorAll('.product-item, li.product-item')).slice(0, 2);
  return tiles.map((t) => {
    const r = t.getBoundingClientRect();
    const txt = [];
    t.querySelectorAll('a, span, p, div').forEach((el) => {
      const rr = el.getBoundingClientRect();
      if (rr.height < 8 || el.children.length > 1) return;
      const s = getComputedStyle(el);
      const tt = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!tt) return;
      txt.push({ tag: el.tagName, txt: tt.slice(0, 40), fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, color: s.color, y: Math.round(rr.y + scrollY), h: Math.round(rr.height) });
    });
    return { box: { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }, txt };
  });
});
fs.writeFileSync(`${OUT}/tile-type-1440.json`, JSON.stringify(tileType, null, 2));

// ---------- collection page ----------
await page.goto(COLLECTION, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(5000);
await page.evaluate(async () => {
  for (let y = 0; y < 2500; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
  window.scrollTo(0, 0);
});
await page.waitForTimeout(1000);
const collection = await page.evaluate(() => {
  const root = document.querySelector('main') || document.body;
  const rows = [];
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const walk = (el, d) => {
    for (const c of Array.from(el.children)) {
      const b = box(c); const cs = getComputedStyle(c);
      if (cs.display === 'none' || b.h < 80) continue;
      rows.push({ d, tag: c.tagName.toLowerCase(), cls: (c.className || '').toString().slice(0, 80), ...b, imgs: c.querySelectorAll('img').length, text: (c.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60) });
      if (d < 3) walk(c, d + 1);
      if (rows.length > 80) return;
    }
  };
  walk(root, 0);
  const h1 = document.querySelector('h1');
  const h1s = h1 ? (() => { const s = getComputedStyle(h1); const r = h1.getBoundingClientRect(); return { txt: h1.textContent.trim().slice(0, 60), fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0], y: Math.round(r.y + scrollY), h: Math.round(r.height) }; })() : null;
  // product grid
  const grid = document.querySelector('.products.grid, .product-items, ul.products');
  const gs = grid ? getComputedStyle(grid) : null;
  const tile = document.querySelector('.product-item');
  const tb = tile ? box(tile) : null;
  const tchild = tile ? Array.from(tile.querySelectorAll('img')).map(i => { const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.height / r.width).toFixed(3) }; }) : [];
  const typeRows = [];
  if (tile) tile.querySelectorAll('a,span,p,h3,h4,div').forEach((el) => {
    const rr = el.getBoundingClientRect(); if (rr.height < 8 || el.children.length > 1) return;
    const s = getComputedStyle(el); const tt = (el.textContent || '').trim().replace(/\s+/g, ' ');
    if (!tt) return;
    typeRows.push({ tag: el.tagName, txt: tt.slice(0, 40), fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, color: s.color, h: Math.round(rr.height) });
  });
  return {
    doc: { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth },
    rows, h1: h1s,
    grid: gs ? { cols: gs.gridTemplateColumns, gap: gs.gap, box: box(grid) } : null,
    tile: { box: tb, imgs: tchild, type: typeRows },
    filterBar: (() => { const f = document.querySelector('[class*="filter" i]'); if (!f) return null; const r = f.getBoundingClientRect(); const s = getComputedStyle(f); return { cls: f.className.toString().slice(0, 60), h: Math.round(r.height), y: Math.round(r.y + scrollY), bg: s.backgroundColor }; })(),
  };
});
fs.writeFileSync(`${OUT}/collection-1440.json`, JSON.stringify(collection, null, 2));
await page.screenshot({ path: `${OUT}/collection-1440-fold.png` });
await page.screenshot({ path: `${OUT}/collection-1440-full.png`, fullPage: true });

// find a product link
const prodHref = await page.evaluate(() => {
  const a = Array.from(document.querySelectorAll('a[href]')).find((x) => /\/p\/|\/product\//.test(x.getAttribute('href') || ''));
  return a ? a.href : null;
});
console.log('product link', prodHref);

// ---------- product page ----------
if (prodHref) {
  await page.goto(prodHref, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const product = await page.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
    const style = (el) => { const s = getComputedStyle(el); return { fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0], color: s.color, pad: s.padding }; };
    const h1 = document.querySelector('h1');
    const price = document.querySelector('[class*="price" i]');
    const cta = document.querySelector('[class*="add-to-cart" i], button[type="submit"], [class*="addtocart" i]');
    const galleryImgs = Array.from(document.querySelectorAll('[class*="gallery" i] img, [class*="media" i] img, .fotorama img, [class*="product-image" i] img'))
      .map((i) => { const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.height / r.width).toFixed(3), top: Math.round(r.y + scrollY) }; })
      .filter((x) => x.w > 150);
    return {
      doc: { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth },
      h1: h1 ? { txt: h1.textContent.trim().slice(0, 80), ...style(h1), box: box(h1) } : null,
      price: price ? { txt: price.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), ...style(price), box: box(price) } : null,
      cta: cta ? { txt: cta.textContent.trim().slice(0, 30), ...style(cta), box: box(cta) } : null,
      gallery: galleryImgs.slice(0, 8),
      sections: Array.from(document.querySelectorAll('main > *, main section, main div[class*="section" i]')).map((el) => { const b = box(el); return b.h > 100 ? { cls: (el.className || '').toString().slice(0, 50), ...b, text: (el.textContent || '').trim().slice(0, 40) } : null; }).filter(Boolean).slice(0, 20),
    };
  });
  fs.writeFileSync(`${OUT}/product-1440.json`, JSON.stringify(product, null, 2));
  await page.screenshot({ path: `${OUT}/product-1440-fold.png` });
  await page.screenshot({ path: `${OUT}/product-1440-full.png`, fullPage: true });
}

await browser.close();
console.log('done');
