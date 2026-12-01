#!/usr/bin/env node
/**
 * apps/web/scripts/v17-link-check.mjs
 *
 * Resolves every internal link rendered on the five Phase 2 routes: the
 * destination must answer < 400 with redirects disabled, and an in-page hash
 * must name an element that exists on the page carrying it.
 *
 * The storefront header's dropdown links live outside the page DOM until the
 * dropdown opens, so the header's four /settings#… anchors are checked
 * explicitly, as are the records the header names.
 *
 * Usage: BASE_URL=http://localhost:3217 node apps/web/scripts/v17-link-check.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3217';
const CHANNEL = process.env['BROWSER_CHANNEL'];
const ROUTES = ['/settings', '/pairs', '/shop', '/browse', '/design-your-own'];

const HEADER_TARGETS = [
  '/settings#ring-settings',
  '/settings#necklace-settings',
  '/settings#earring-settings',
  '/settings#three-stone-settings',
  '/settings/SET-ARCH-SOL-01',
  '/settings/SET-BEZEL-SIGNET-02',
  '/settings/SET-TRILOGY-TAPER-03',
  '/settings/SET-EAR-STUD-05',
  '/design-your-own#dyoj-studio',
];

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const links = new Map();
const hashTargets = new Map();

for (const route of ROUTES) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
  const found = await page.evaluate(() => {
    const hrefs = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? '');
    const hashes = [...document.querySelectorAll('[id]')].map((el) => el.id);
    return { hrefs, hashes };
  });
  for (const href of found.hrefs) {
    if (!href.startsWith('/')) continue;
    const target = href.split('#')[0] === '' ? route : href.split('#')[0];
    if (!links.has(href)) links.set(href, []);
    links.get(href).push(route);
    const hash = href.includes('#') ? href.split('#')[1] : null;
    if (hash !== null) hashTargets.set(href, found.hashes.includes(hash));
    void target;
  }
}

const results = [];
for (const href of [...links.keys()].sort()) {
  const path = href.split('#')[0];
  const response = await context.request.get(`${BASE}${path === '' ? '/' : path}`, {
    maxRedirects: 0,
    failOnStatusCode: false,
  });
  const hash = href.includes('#') ? href.split('#')[1] : null;
  const hashOk = hash === null ? true : hashTargets.get(href) === true;
  results.push({
    href,
    status: response.status(),
    hashOk,
    from: [...new Set(links.get(href))],
  });
}

for (const href of HEADER_TARGETS) {
  const [path, hash] = href.split('#');
  const response = await context.request.get(`${BASE}${path}`, {
    maxRedirects: 0,
    failOnStatusCode: false,
  });
  let hashOk = true;
  if (hash !== undefined) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    hashOk = (await page.locator(`#${hash}`).count()) > 0;
  }
  results.push({ href, status: response.status(), hashOk, from: ['storefront header'] });
}

await browser.close();

const failing = results.filter((row) => row.status >= 400 || row.hashOk === false);
for (const row of results) {
  console.log(
    `${row.status < 400 && row.hashOk ? 'OK  ' : 'FAIL'} ${String(row.status).padEnd(4)} ${
      row.hashOk ? 'hash-ok' : 'HASH-MISSING'
    }  ${row.href}`,
  );
}
console.log(`\n${results.length} destinations checked, ${failing.length} failing`);
process.exit(failing.length === 0 ? 0 : 1);
