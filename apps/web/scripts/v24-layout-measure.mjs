#!/usr/bin/env node
/**
 * apps/web/scripts/v24-layout-measure.mjs
 *
 * Measures the built editorial pages the same way the reference was measured,
 * so docs/design-shots/v24/README.md can put the two columns side by side
 * instead of asserting a resemblance.
 *
 * Usage: BASE_URL=http://localhost:3240 node apps/web/scripts/v24-layout-measure.mjs
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3240';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../../../docs/design-shots/v24/layout-measurements.json');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = {};

for (const [name, url] of [
  ['home', '/'],
  ['gemstones', '/gemstones'],
  ['variety', '/tanzanite'],
  ['jewellery', '/jewellery'],
]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(600);
  await page.evaluate(async () => {
    const step = 600;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);

  results[name] = await page.evaluate(() => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const px = (value) => Math.round(parseFloat(value) * 100) / 100;
    const type = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        family: s.fontFamily.split(',')[0].replace(/["']/g, ''),
        size: px(s.fontSize),
        lineHeight: s.lineHeight === 'normal' ? 'normal' : px(s.lineHeight),
        weight: s.fontWeight,
        tracking: s.letterSpacing === 'normal' ? 'normal' : px(s.letterSpacing),
        ...rect(el),
      };
    };

    const masthead = document.querySelector('.mp-masthead');
    const h1 = document.querySelector('h1');
    const lede = document.querySelector('.mp-lede');
    const band = document.querySelector('.ed-band');
    const bandMedia = document.querySelector('.ed-band__media');
    const grid = document.querySelector('.mp-grid');
    const card = document.querySelector('.mp-card');
    const cardMedia = document.querySelector('.mp-card__media');
    const pair = document.querySelector('.ed-pair__media');
    const strip = document.querySelector('.ed-strip');
    const stripItem = document.querySelector('.ed-strip__media');

    const sections = Array.from(document.querySelectorAll('.ed-home > section')).map((el) => ({
      cls: el.className,
      ...rect(el),
    }));

    return {
      doc: { width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight },
      masthead: masthead ? rect(masthead) : null,
      h1: type('h1'),
      lede: type('.mp-lede'),
      band: band ? rect(band) : null,
      bandMedia: bandMedia ? rect(bandMedia) : null,
      grid: grid ? { ...rect(grid), gap: getComputedStyle(grid).gap } : null,
      card: card ? rect(card) : null,
      cardMedia: cardMedia ? rect(cardMedia) : null,
      cardName: type('.mp-card .mp-card__name'),
      cardKind: type('.mp-card__kind'),
      pairMedia: pair ? rect(pair) : null,
      strip: strip ? { ...rect(strip), gap: getComputedStyle(strip).gap } : null,
      stripItem: stripItem ? rect(stripItem) : null,
      sections,
    };
  });
  await ctx.close();
  console.log(name, JSON.stringify(results[name].band ?? results[name].h1));
}

writeFileSync(OUT, JSON.stringify(results, null, 2));
await browser.close();
console.log('written', OUT);
