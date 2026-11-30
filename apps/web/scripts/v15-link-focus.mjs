#!/usr/bin/env node
/**
 * apps/web/scripts/v15-link-focus.mjs
 *
 * Three checks the design gates need, all measured on the running build:
 *   1. every internal href on the homepage resolves (GET, redirects followed);
 *   2. the first keyboard stops each paint a visible focus indicator;
 *   3. the hero search still answers its documented keyboard contract:
 *      "/" focuses, Escape clears then blurs, ArrowDown moves the active
 *      suggestion, Enter opens it.
 *
 * Usage: BASE_URL=http://localhost:3115 node scripts/v15-link-focus.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3115';
const ENDPOINT = '**/api/fresh/catalogue/gemstones*';

let failures = 0;
const fail = (message) => {
  failures += 1;
  console.log(`FAIL ${message}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

/* 1 — links */
const hrefs = await page.evaluate(() =>
  [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))].filter(
    (href) => href !== null && href.startsWith('/'),
  ),
);
console.log(`links on /: ${hrefs.length}`);
for (const href of hrefs) {
  const response = await context.request.get(`${BASE}${href}`, { maxRedirects: 10 });
  if (response.status() >= 400) fail(`${href} -> ${response.status()}`);
}

/* 2 — focus */
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const stops = [];
for (let i = 0; i < 26; i += 1) {
  await page.keyboard.press('Tab');
  const stop = await page.evaluate(() => {
    const el = document.activeElement;
    if (el === null) return null;
    const visible = (node) => {
      if (node === null || node === undefined) return false;
      const s = getComputedStyle(node);
      return (
        (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
      );
    };
    const s = getComputedStyle(el);
    return {
      tag: el.tagName,
      text:
        el.getAttribute('aria-label') ??
        el.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40) ??
        el.tagName,
      outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0,
      shadow: s.boxShadow !== 'none',
      /* The hero search rings the field, not the bare input. */
      parentRing: visible(el.closest('form')),
    };
  });
  if (stop !== null) stops.push(stop);
}
const invisible = stops.filter(
  (stop) => stop.outline === false && stop.shadow === false && stop.parentRing === false,
);
console.log(`focus stops: ${stops.length}; without a visible indicator: ${invisible.length}`);
if (invisible.length > 0) fail(`invisible focus on ${JSON.stringify(invisible)}`);

/* 3 — the search's keyboard contract */
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const input = page.locator('.mh6-search__input');
await page.locator('body').click({ position: { x: 5, y: 5 } });
await page.keyboard.press('/');
if (!(await input.evaluate((el) => el === document.activeElement))) fail('"/" did not focus the field');
else console.log('"/" focuses the field');

await page.keyboard.type('tanz');
await page.keyboard.press('Escape');
const afterEscape = await input.evaluate((el) => ({
  value: el.value,
  focused: el === document.activeElement,
}));
if (afterEscape.value !== '') fail(`Escape did not clear the field (value "${afterEscape.value}")`);
else console.log('Escape clears the field');
await page.keyboard.press('Escape');
if (await input.evaluate((el) => el === document.activeElement)) fail('a second Escape did not blur the field');
else console.log('a second Escape blurs the field');

/* Arrows and Enter need suggestions: stub the endpoint with the page's own
   demo records, read from the collection cards. */
const suggestions = await page.evaluate(() =>
  [...document.querySelectorAll('.mh15-stone')].map((link) => ({
    slug: (link.getAttribute('href') ?? '').replace('/products/', ''),
    name: link.querySelector('.mh15-stone__record')?.textContent?.trim() ?? '',
    kind: 'SINGLE',
    variety: 'Tanzanite',
    origin: 'Merelani, Tanzania',
    price_amount: 2480,
  })),
);
await page.route(ENDPOINT, async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: suggestions }) });
});
await input.click();
await page.keyboard.type('tanz');
await page.waitForTimeout(900);
await page.keyboard.press('ArrowDown');
const active = await page.evaluate(() => {
  const option = document.querySelector('.mh6-search__option.is-active');
  const field = document.querySelector('.mh6-search__input');
  return {
    option: option?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    activeDescendant: field?.getAttribute('aria-activedescendant') ?? null,
    expanded: field?.getAttribute('aria-expanded') ?? null,
  };
});
if (active.option === null) fail('ArrowDown did not move the active suggestion');
else console.log(`ArrowDown activates a suggestion; aria-activedescendant=${active.activeDescendant}, aria-expanded=${active.expanded}`);

const before = page.url();
await page.keyboard.press('Enter');
await page.waitForTimeout(1200);
if (page.url() === before) fail('Enter did not open the active suggestion');
else console.log(`Enter opens the active suggestion (${page.url().replace(BASE, '')})`);

await browser.close();
console.log(failures === 0 ? '\nlink/focus/keyboard: clean' : `\nlink/focus/keyboard: ${failures} failure(s)`);
process.exit(failures === 0 ? 0 : 1);
