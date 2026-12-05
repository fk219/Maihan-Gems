import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
const URL = 'https://www.tiffany.com/jewelry/necklaces-pendants/tiffany-hardwear-necklaces-pendants-1364387664.html';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const b = await chromium.launch({ channel: 'chrome', headless: true });

for (const width of [1440, 390]) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, locale: 'en-US', userAgent: UA, isMobile: width < 500, hasTouch: width < 500 });
  const p = await c.newPage();
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForTimeout(6500);
  try { const x = p.locator('button[aria-label*="close" i]').first(); if (await x.count()) await x.click({ timeout: 3000 }); } catch {}
  await p.keyboard.press('Escape').catch(() => {});
  await p.evaluate(async () => { for (let y = 0; y < 2600; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } window.scrollTo(0, 0); });
  await p.waitForTimeout(1000);
  const d = await p.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
    const style = (el) => { const s = getComputedStyle(el); return { fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, ff: s.fontFamily.split(',')[0].replace(/["']/g, ''), tt: s.textTransform, color: s.color, pad: s.padding }; };
    const h1 = document.querySelector('h1');
    const price = document.querySelector('[class*="price" i]');
    const cta = Array.from(document.querySelectorAll('button')).find((btn) => /add to (bag|cart)/i.test(btn.textContent || ''));
    const imgs = Array.from(document.querySelectorAll('img')).map((i) => { const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.height / Math.max(1, r.width)).toFixed(3), top: Math.round(r.top + scrollY) }; }).filter((i) => i.w > 150).slice(0, 10);
    const rows = [];
    const walk = (el, d2) => {
      for (const ch of Array.from(el.children)) {
        const bb = box(ch); const cs = getComputedStyle(ch);
        if (cs.display === 'none' || bb.h < 90) continue;
        rows.push({ d: d2, tag: ch.tagName.toLowerCase(), cls: (ch.className || '').toString().slice(0, 50), ...bb, text: (ch.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 36) });
        if (d2 < 2) walk(ch, d2 + 1);
        if (rows.length > 24) return;
      }
    };
    walk(document.querySelector('main') || document.body, 0);
    return { doc: { h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth }, h1: h1 ? { txt: h1.textContent.trim().slice(0, 80), ...style(h1), box: box(h1) } : null, price: price ? { txt: price.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), ...style(price), box: box(price) } : null, cta: cta ? { txt: cta.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), ...style(cta), box: box(cta) } : null, imgs, rows };
  });
  fs.writeFileSync(`${OUT}/pdp-${width}.json`, JSON.stringify(d, null, 2));
  await p.screenshot({ path: `${OUT}/pdp-${width}-fold.png` });
  if (width === 1440) await p.screenshot({ path: `${OUT}/pdp-1440-full.png`, fullPage: true });
  console.log('PDP ' + width, JSON.stringify(d.h1), JSON.stringify(d.price), JSON.stringify(d.cta));
  console.log(JSON.stringify(d.imgs));
  await c.close();
}
await b.close();
