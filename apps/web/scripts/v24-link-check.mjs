#!/usr/bin/env node
/**
 * apps/web/scripts/v24-link-check.mjs
 *
 * Every internal destination the v24 routes render must resolve. Anchors are
 * collected from the rendered page, each unique same-origin path is requested
 * with redirects disabled (so a 301 is reported as a 301), and a hash target is
 * checked against the id in the page it points at.
 *
 * Usage (production server, DATABASE_URL empty):
 *   BASE_URL=http://localhost:3240 node apps/web/scripts/v24-link-check.mjs
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3240';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../../../docs/design-shots/v24/link-check.json');

const STATES = [
  '/',
  '/gemstones',
  '/jewellery',
  '/tanzanite',
  '/colour/blue',
  '/search?q=tanzanite',
  '/settings',
  '/products/merelani-cushion-tanzanite-2-84ct',
  '/settings/SET-BEZEL-SIGNET-02',
];

const browser = await chromium.launch({ channel: process.env['BROWSER_CHANNEL'] ?? 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const found = new Map();
for (const state of STATES) {
  await page.goto(BASE + state, { waitUntil: 'networkidle' });
  const anchors = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[href]')).map((a) => ({
      href: a.getAttribute('href'),
      text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
    })),
  );
  for (const anchor of anchors) {
    if (!anchor.href || /^(mailto:|tel:|https?:\/\/)/.test(anchor.href)) continue;
    const url = new URL(anchor.href, BASE + state);
    if (url.origin !== new URL(BASE).origin) continue;
    const key = url.pathname + url.search;
    if (!found.has(key)) found.set(key, { path: key, hash: url.hash, from: state, text: anchor.text });
  }
}

const results = [];
for (const entry of found.values()) {
  const response = await page.request.get(BASE + entry.path, { maxRedirects: 0 });
  let hashOk = null;
  if (entry.hash && response.status() === 200) {
    await page.goto(BASE + entry.path, { waitUntil: 'domcontentloaded' });
    hashOk = await page.evaluate((id) => document.getElementById(id) !== null, decodeURIComponent(entry.hash.slice(1)));
  }
  results.push({ ...entry, status: response.status(), hashOk });
}

await browser.close();
writeFileSync(OUT, JSON.stringify({ base: BASE, checked: results.length, results }, null, 2));

const bad = results.filter((r) => r.status !== 200 || r.hashOk === false);
for (const r of results) {
  console.log(`${String(r.status).padStart(3)}${r.hashOk === false ? ' HASH-MISS' : ''}  ${r.path}  <- ${r.from}`);
}
console.log(`\n${results.length} destinations, ${bad.length} failing`);
process.exit(bad.length === 0 ? 0 : 1);
