import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'en-US',
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
await page.goto('https://www.tiffany.ae/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(5000);

const links = await page.evaluate(() =>
  Array.from(document.querySelectorAll('a[href]'))
    .map((a) => ({ t: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), h: a.getAttribute('href') }))
    .filter((l) => l.h && !l.h.startsWith('#') && !l.h.startsWith('javascript'))
);
fs.writeFileSync(`${OUT}/links.json`, JSON.stringify(links, null, 2));

const tree = await page.evaluate(() => {
  const rows = [];
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const walk = (el, depth) => {
    for (const c of Array.from(el.children)) {
      const b = box(c);
      const cs = getComputedStyle(c);
      if (cs.display === 'none' || b.h < 60) continue;
      const bgImg = cs.backgroundImage !== 'none';
      const text = (c.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70);
      const imgs = c.querySelectorAll('img').length;
      const vids = c.querySelectorAll('video').length;
      rows.push({ d: depth, tag: c.tagName.toLowerCase(), cls: (c.className || '').toString().slice(0, 90), ...b, bgImg, imgs, vids, text });
      if (depth < 4 && b.h > 80 && rows.length < 400) walk(c, depth + 1);
    }
  };
  const main = document.querySelector('main') || document.querySelector('[role="main"]') || document.body;
  walk(main, 0);
  return rows;
});
fs.writeFileSync(`${OUT}/tree-1440.json`, JSON.stringify(tree, null, 2));
console.log('links', links.length, 'tree', tree.length);

// product tile composition: first product card in the slider
const tile = await page.evaluate(() => {
  const img = Array.from(document.querySelectorAll('img')).find((i) => i.loading === 'lazy' && i.getBoundingClientRect().width > 200);
  if (!img) return null;
  let card = img;
  for (let i = 0; i < 6 && card.parentElement; i++) {
    const r = card.getBoundingClientRect();
    if (r.height > 240 && r.width > 200) break;
    card = card.parentElement;
  }
  const grab = (root) => {
    const out = [];
    root.querySelectorAll('img, a, span, p, div, h3, h4').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 8) return;
      if (el.children.length > 2) return;
      const cs = getComputedStyle(el);
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!txt && el.tagName !== 'IMG') return;
      out.push({
        tag: el.tagName.toLowerCase(),
        txt: txt.slice(0, 40),
        fs: Math.round(parseFloat(cs.fontSize) * 100) / 100,
        fw: cs.fontWeight,
        lh: cs.lineHeight,
        ls: cs.letterSpacing,
        ff: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
        pad: cs.padding,
        y: Math.round(r.y + window.scrollY),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    });
    return out;
  };
  const cardBox = card.getBoundingClientRect();
  return { card: { x: Math.round(cardBox.x), y: Math.round(cardBox.y), w: Math.round(cardBox.width), h: Math.round(cardBox.height) }, items: grab(card).slice(0, 25) };
});
fs.writeFileSync(`${OUT}/tile-1440.json`, JSON.stringify(tile, null, 2));

await browser.close();
console.log('done');
