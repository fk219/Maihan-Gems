import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const browser = await chromium.launch({ channel: 'chrome', headless: true });

const probeFn = () => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const style = (el) => { const s = getComputedStyle(el); return { fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0].replace(/["']/g, ''), color: s.color, bg: s.backgroundColor, tt: s.textTransform, pad: s.padding, border: s.border, radius: s.borderRadius }; };
  const h1 = document.querySelector('h1');
  const tiles = Array.from(document.querySelectorAll('[class*="product-item" i], [class*="product-card" i], li[class*="product" i]')).filter((t) => t.getBoundingClientRect().width > 120 && t.getBoundingClientRect().height > 200);
  const firstTile = tiles[0];
  const imageTile = firstTile ? firstTile.querySelector('img') : null;
  const toolbar = document.querySelector('[class*="toolbar" i], [class*="plp-" i][class*="bar" i], [class*="filter-bar" i]');
  const toolbarRow = Array.from(document.querySelectorAll('button, div, nav')).find((el) => /SORT BY/i.test(el.textContent || '') && el.getBoundingClientRect().height < 120 && el.getBoundingClientRect().height > 30);
  return {
    doc: { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth },
    h1: h1 ? { txt: h1.textContent.trim().slice(0, 80), ...style(h1), box: box(h1) } : null,
    tileCount: tiles.length,
    tile: firstTile ? {
      box: box(firstTile),
      img: imageTile ? (() => { const r = imageTile.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.height / r.width).toFixed(3) }; })() : null,
      type: Array.from(firstTile.querySelectorAll('span,div,p,a,h3')).filter((el) => el.children.length < 2 && (el.textContent || '').trim()).slice(0, 8).map((el) => ({ txt: (el.textContent || '').trim().slice(0, 40), ...style(el), h: Math.round(el.getBoundingClientRect().height) })),
    } : null,
    toolbar: toolbarRow ? { ...box(toolbarRow), txt: (toolbarRow.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60) } : null,
    gridGap: (() => { const g = document.querySelector('[class*="product-grid" i], [class*="grid" i]'); if (!g) return null; const s = getComputedStyle(g); return { cols: s.gridTemplateColumns, gap: s.gap, display: s.display }; })(),
  };
};

async function dismiss(page) {
  for (let i = 0; i < 3; i++) {
    try {
      const btn = page.locator('button[aria-label*="close" i], [class*="modal" i] button[class*="close" i], .modal-close').first();
      if (await btn.count()) { await btn.click({ timeout: 3000 }); await page.waitForTimeout(600); }
      else break;
    } catch { break; }
  }
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(400);
}

for (const width of [1440, 1024, 768, 390]) {
  const ctx = await browser.newContext({
    viewport: { width, height: width >= 1024 ? 900 : 844 },
    locale: 'en-US',
    userAgent: width < 500 ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : UA,
    isMobile: width < 500,
    hasTouch: width < 500,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  await page.goto('https://www.tiffany.com/jewelry/necklaces-pendants/', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(7000);
  await dismiss(page);
  await page.evaluate(async () => { for (let y = 0; y < 2600; y += 450) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(1200);
  const data = await page.evaluate(probeFn);
  fs.writeFileSync(`${OUT}/plp-${width}.json`, JSON.stringify(data, null, 2));
  await page.screenshot({ path: `${OUT}/plp-${width}-fold.png` });
  if (width === 1440) {
    await page.screenshot({ path: `${OUT}/plp-1440-full.png`, fullPage: true });
    const html = await page.content();
    const m = html.match(/href="(\/[^"]*\/p\/[^"]+)"/);
    console.log('product match', m && m[1]);
    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')).filter((h) => h && h.includes('/p/')));
    console.log('p hrefs', hrefs.slice(0, 4));
    if (hrefs.length) fs.writeFileSync(`${OUT}/pdp-url.txt`, 'https://www.tiffany.com' + hrefs[0]);
  }
  console.log('plp', width, JSON.stringify(data).slice(0, 260));
  await ctx.close();
}

// PDP
const pdpUrl = fs.existsSync(`${OUT}/pdp-url.txt`) ? fs.readFileSync(`${OUT}/pdp-url.txt`, 'utf8').trim() : null;
if (pdpUrl) {
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({
      viewport: { width, height: width >= 1024 ? 900 : 844 },
      locale: 'en-US',
      isMobile: width < 500,
      hasTouch: width < 500,
      userAgent: width < 500 ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : UA,
    });
    const page = await ctx.newPage();
    await page.goto(pdpUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(7000);
    await dismiss(page);
    await page.evaluate(async () => { for (let y = 0; y < 3000; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(1000);
    const p = await page.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
      const style = (el) => { const s = getComputedStyle(el); return { fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0].replace(/["']/g, ''), color: s.color, bg: s.backgroundColor, tt: s.textTransform, pad: s.padding, border: s.border }; };
      const h1 = document.querySelector('h1');
      const price = document.querySelector('[class*="price" i]');
      const cta = Array.from(document.querySelectorAll('button')).find((b) => /add to (bag|cart)/i.test(b.textContent || ''));
      const imgs = Array.from(document.querySelectorAll('main img, [class*="product" i] img')).map((i) => { const r = i.getBoundingClientRect(); return r.width > 150 ? { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.height / r.width).toFixed(3), top: Math.round(r.top + scrollY) } : null; }).filter(Boolean).slice(0, 8);
      const rows = [];
      const walk = (el, d) => {
        for (const c of Array.from(el.children)) {
          const b = box(c); const cs = getComputedStyle(c);
          if (cs.display === 'none' || b.h < 90) continue;
          rows.push({ d, tag: c.tagName.toLowerCase(), cls: (c.className || '').toString().slice(0, 55), ...b, text: (c.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 44) });
          if (d < 3) walk(c, d + 1);
          if (rows.length > 40) return;
        }
      };
      walk(document.querySelector('main') || document.body, 0);
      return {
        url: location.href,
        doc: { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth },
        h1: h1 ? { txt: h1.textContent.trim().slice(0, 80), ...style(h1), box: box(h1) } : null,
        price: price ? { txt: price.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), ...style(price), box: box(price) } : null,
        cta: cta ? { txt: cta.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), ...style(cta), box: box(cta) } : null,
        imgs, rows,
      };
    });
    fs.writeFileSync(`${OUT}/pdp-${width}.json`, JSON.stringify(p, null, 2));
    await page.screenshot({ path: `${OUT}/pdp-${width}-fold.png` });
    if (width === 1440) await page.screenshot({ path: `${OUT}/pdp-1440-full.png`, fullPage: true });
    console.log('pdp', width, p.url, JSON.stringify(p.h1), JSON.stringify(p.price), JSON.stringify(p.cta));
    await ctx.close();
  }
}

await browser.close();
console.log('done');
