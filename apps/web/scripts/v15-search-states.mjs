#!/usr/bin/env node
/**
 * apps/web/scripts/v15-search-states.mjs
 *
 * The hero search's state sheet: one frame per state the field can be in, at
 * 390, composed into a single sheet for the design evidence.
 *
 * The idle, focus and error states are the live page (the catalogue endpoint
 * is unreachable in the offline build, so the panel's honest error is what a
 * reader actually gets). The populated, loading and empty states need a
 * response the offline build cannot produce, so the script stubs the endpoint
 * with the page's OWN fixture records: the names, slugs and prices are read
 * from the collection cards already in the DOM, not invented.
 *
 * Nothing here touches the shipped page.
 *
 * Usage: BASE_URL=http://localhost:3115 node scripts/v15-search-states.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3115';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v15');

mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();

const openHome = async () => {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForTimeout(500);
};

/** The page's own demo records, used as stub suggestions. */
const readRecords = async () => {
  return page.evaluate(() =>
    [...document.querySelectorAll('.mh15-stone')].map((link) => ({
      href: link.getAttribute('href') ?? '',
      name: link.querySelector('.mh15-stone__record')?.textContent?.trim() ?? '',
      price: link.querySelector('.mh15-stone__fact')?.textContent?.trim() ?? '',
    })),
  );
};

const clipForField = async () => {
  const box = await page.locator('.mh6-search__form').boundingBox();
  if (box === null) throw new Error('the search field is not on the page');
  const viewport = page.viewportSize() ?? { width: 390, height: 844 };
  const y = Math.max(0, Math.round(box.y - 52));
  /* Tall enough to hold the field and the panel it opens downward. */
  const bottom = Math.min(viewport.height, Math.round(box.y + box.height + 300));
  return { x: 0, y, width: viewport.width, height: Math.max(160, bottom - y) };
};

const shoot = async (name) => {
  const clip = await clipForField();
  const file = path.join(OUT_DIR, `search-${name}-390.png`);
  await page.screenshot({ path: file, clip });
  console.log(`  ${name.padEnd(8)} ${path.relative(process.cwd(), file).replaceAll('\\', '/')}`);
  return file;
};

const stateFiles = [];
const record = async (name, file, caption) => stateFiles.push({ name, file, caption });

await openHome();
const records = await readRecords();
const suggestions = records.slice(0, 4).map((item, index) => ({
  slug: item.href.replace('/products/', ''),
  name: item.name,
  kind: 'SINGLE',
  variety: index === 0 ? 'Tanzanite' : index === 1 ? 'Sapphire' : 'Emerald',
  origin: index === 0 ? 'Merelani, Tanzania' : index === 1 ? 'Sri Lanka' : 'Zambia',
  price_amount: Number((item.price.split('·')[1] ?? '').replace(/[^0-9.]/g, '')) || null,
}));

console.log('search states:');

/* 1 — idle: empty field, the "/" hint advertising the shortcut. */
await page.mouse.click(195, 60);
await page.waitForTimeout(150);
await record('idle', await shoot('idle'), 'At rest: empty field, the "/" hint, the arrow control');

/* 2 — focus: the ring belongs to the field, not the bare input. */
await page.locator('.mh6-search__input').focus();
await page.waitForTimeout(200);
await record('focus', await shoot('focus'), 'Focus: a 2 px pale-gold ring on the field');

/* 3 — loading: the request is in flight. The route is held open for the shot
   and aborted afterwards; the next state reloads the page. */
const ENDPOINT = '**/api/fresh/catalogue/gemstones*';
let held = null;
const hold = (route) => {
  held = route;
};
await page.route(ENDPOINT, hold);
await page.locator('.mh6-search__input').fill('tanz');
await page.waitForTimeout(700);
await record('loading', await shoot('loading'), 'Typing: the clear control replaces the hint, the panel reads the catalogue');
await page.unroute(ENDPOINT, hold);
if (held !== null) await held.abort().catch(() => {});
held = null;

/* 4 — populated: stub the endpoint with the page's own records. */
await openHome();
await page.route(ENDPOINT, async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ items: suggestions }),
  });
});
await page.locator('.mh6-search__input').fill('tanz');
await page.waitForTimeout(900);
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(200);
await record('results', await shoot('results'), 'Results: one row active, arrow keys move through it');
await page.unroute(ENDPOINT);

/* 5 — empty. */
await openHome();
await page.route(ENDPOINT, async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', body: '{"items":[]}' });
});
await page.locator('.mh6-search__input').fill('zzzz');
await page.waitForTimeout(900);
await record('empty', await shoot('empty'), 'No match: the panel says so and offers the full catalogue');
await page.unroute(ENDPOINT);

/* 6 — error: the live page, since the offline build has no catalogue. */
await openHome();
await page.locator('.mh6-search__input').fill('tanz');
await page.waitForTimeout(1800);
await record('error', await shoot('error'), 'Error: the record cannot be read, and says it');

/* ── the sheet ─────────────────────────────────────────────────────────── */
const cells = stateFiles
  .map((state) => {
    const data = readFileSync(state.file).toString('base64');
    return `
    <figure>
      <img src="data:image/png;base64,${data}" alt="">
      <figcaption><strong>${state.name}</strong><span>${state.caption}</span></figcaption>
    </figure>`;
  })
  .join('');

const sheet = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
  html, body { margin: 0; background: #fbf8f2; }
  body { width: 1240px; padding: 32px; font-family: system-ui, sans-serif; color: #0d1b2a; }
  h1 { font-size: 22px; font-weight: 600; margin: 0 0 4px; letter-spacing: -0.01em; }
  p.lede { margin: 0 0 24px; font-size: 13px; color: #526071; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  figure { margin: 0; }
  img { display: block; width: 100%; border-radius: 16px; background: #08121e; }
  figcaption { display: grid; gap: 2px; margin-top: 8px; font-size: 12px; line-height: 17px; }
  figcaption strong { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #8b6914; }
  figcaption span { color: #526071; }
</style></head>
<body>
  <h1>Hero search: states, 390</h1>
  <p class="lede">Rounded field, gold gradient hairline, one named control. Keyboard contract unchanged: / focuses, Escape clears then blurs, arrows move, Enter submits.</p>
  <div class="grid">${cells}</div>
</body></html>`;

await page.setContent(sheet, { waitUntil: 'load' });
await page.setViewportSize({ width: 1240, height: 900 });
await page.waitForTimeout(350);
const sheetPath = path.join(OUT_DIR, 'hero-search-states.png');
await page.screenshot({ path: sheetPath, fullPage: true });
writeFileSync(
  path.join(OUT_DIR, 'search-states.json'),
  JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), states: stateFiles.map((s) => ({ state: s.name, caption: s.caption, file: path.basename(s.file) })) }, null, 2),
);

console.log(`\nsheet: ${path.relative(process.cwd(), sheetPath).replaceAll('\\', '/')}`);
await browser.close();
