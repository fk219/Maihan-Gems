import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US', userAgent: UA });
const page = await ctx.newPage();
await page.goto('https://www.tiffany.ae/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(6000);

// nav structure: top-level items and whether the menu is hover- or click-driven
const nav = await page.evaluate(() => {
  const header = document.querySelector('header');
  if (!header) return null;
  const items = Array.from(header.querySelectorAll('nav > ul > li, [class*="nav"] > ul > li')).slice(0, 8).map((li) => {
    const a = li.querySelector('a');
    const sub = li.querySelector('ul, [class*="submenu"]');
    return { label: (a ? a.textContent : '').trim().slice(0, 20), hasSub: !!sub, subItems: sub ? sub.querySelectorAll('a').length : 0 };
  });
  const cs = getComputedStyle(header);
  return { height: Math.round(header.getBoundingClientRect().height), items, position: cs.position, bg: cs.backgroundColor };
});

// motion: sample transitions on interactive and media elements
const motion = await page.evaluate(() => {
  const rows = [];
  const seen = new Set();
  document.querySelectorAll('a, button, img, .product-item, .homepage-banner__list, .main-banner-wrapper, .Category-banner, h2, h3').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.transitionDuration === '0s' && cs.animationName === 'none') return;
    const key = cs.transitionProperty + '|' + cs.transitionDuration + '|' + cs.transitionTimingFunction;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({
      tag: el.tagName,
      cls: (el.className || '').toString().slice(0, 40),
      props: cs.transitionProperty,
      dur: cs.transitionDuration,
      ease: cs.transitionTimingFunction,
      anim: cs.animationName,
      animDur: cs.animationDuration,
    });
  });
  return rows.slice(0, 20);
});

// hover a product tile: what changes
const hover = await page.evaluate(() => {
  const tile = document.querySelector('.product-item');
  if (!tile) return null;
  const img = tile.querySelector('img');
  const cs = getComputedStyle(tile);
  const ic = img ? getComputedStyle(img) : null;
  return { tileTransition: cs.transition, imgTransition: ic ? ic.transition : null, imgsInTile: tile.querySelectorAll('img').length };
});

// menus: does the submenu appear on hover only?
await page.hover('header nav a').catch(() => {});
await page.waitForTimeout(700);
const afterHover = await page.evaluate(() => {
  const menu = document.querySelector('[class*="submenu"], .revton-navigation__submenu');
  if (!menu) return null;
  const cs = getComputedStyle(menu);
  const r = menu.getBoundingClientRect();
  return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity, h: Math.round(r.height), transition: cs.transition };
});

fs.writeFileSync(`${OUT}/nav-motion.json`, JSON.stringify({ nav, motion, hover, afterHover }, null, 2));
console.log(JSON.stringify({ nav, hover, afterHover }, null, 2));
console.log('motion rows', motion.length);
console.log(JSON.stringify(motion, null, 1).slice(0, 2500));
await browser.close();
