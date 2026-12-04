#!/usr/bin/env node
/**
 * apps/web/scripts/v20-link-check.mjs
 *
 * Every internal destination the eleven converted routes render must resolve.
 * The script opens each state once, collects every anchor inside the page
 * plate, and requests each unique path with redirects disabled, so a 301 is
 * reported as a 301 rather than hidden behind a 200. Hash targets are checked
 * in the page they point at.
 *
 * A destination that depends on a signed-in session or a catalogue row is
 * tagged, not silently passed: this build has neither.
 *
 * Usage (production server, DATABASE_URL empty):
 *   BASE_URL=http://localhost:3220 node apps/web/scripts/v20-link-check.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3220';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v20');
const CHANNEL = process.env['BROWSER_CHANNEL'];

const STATES = [
  '/about',
  '/about/provenance',
  '/about/not-yet-published',
  '/blog',
  '/blog/field-notes-merelani-block-d-2026',
  '/blog/not-yet-published',
  '/education',
  '/education/gemology/tanzanite-trichroism',
  '/education/not-yet-published',
  '/policy',
  '/policy/shipping-and-returns',
  '/policy/not-yet-published',
  '/showrooms',
  '/showrooms/geneva',
  '/showrooms/not-yet-published',
  '/contact',
  '/financing',
  '/protection-plan',
  '/unsubscribe',
];

/** A destination whose answer depends on state this build does not have. */
const TAGS = {
  '/account': 'signed-out door; 200 is the sign-in surface',
};

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const sources = new Map();
const hashTargets = [];
for (const state of STATES) {
  const response = await page.goto(`${BASE}${state}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (response === null || response.status() !== 200) {
    console.error(`v20-link-check: ${state} answered ${response?.status() ?? 0}`);
    process.exit(1);
  }

  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll('.mp-page a[href]')]
      .map((anchor) => anchor.getAttribute('href'))
      .filter((href) => href !== null),
  );

  for (const href of hrefs) {
    if (!href.startsWith('/')) continue;
    const [pathname, hash] = href.split('#');
    if (pathname === undefined || pathname.length === 0) continue;

    const list = sources.get(pathname) ?? [];
    if (!list.includes(state)) list.push(state);
    sources.set(pathname, list);

    if (hash !== undefined && hash.length > 0) {
      hashTargets.push({ path: pathname, hash: `#${hash}`, from: state });
    }
  }
}

const results = [];
for (const [pathname, from] of [...sources.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const response = await context.request.get(`${BASE}${pathname}`, { maxRedirects: 0 });
  results.push({
    path: pathname,
    status: response.status(),
    ok: response.status() === 200,
    tag: TAGS[pathname] ?? null,
    from,
  });
}

/* Hash targets, checked in the page that carries them. */
const hashChecks = [];
for (const target of hashTargets) {
  await page.goto(`${BASE}${target.path}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const found = await page.evaluate((hash) => {
    try {
      return document.querySelector(hash) !== null;
    } catch {
      return false;
    }
  }, target.hash);
  hashChecks.push({ ...target, found });
}

await browser.close();

const failing = results.filter((entry) => !entry.ok);
const missingHashTargets = hashChecks.filter((entry) => !entry.found);
const summary = {
  base: BASE,
  states: STATES.length,
  destinations: results.length,
  failing: failing.length,
  failures: failing,
  redirects: results.filter((entry) => entry.status >= 300 && entry.status < 400),
  tagged: results.filter((entry) => entry.tag !== null),
  hashTargets: hashChecks.length,
  missingHashTargets: missingHashTargets.length,
  hashChecks,
  results,
};

writeFileSync(path.join(OUT_DIR, 'link-check.json'), JSON.stringify(summary, null, 2));
console.log(
  `link-check: ${results.length} destinations, ${failing.length} failing, ${summary.redirects.length} redirects, ${hashChecks.length} hash targets (${missingHashTargets.length} missing)`,
);
if (failing.length > 0) {
  for (const entry of failing) console.error(`  ${entry.status} ${entry.path} (from ${entry.from.join(', ')})`);
  process.exit(1);
}
if (missingHashTargets.length > 0) {
  for (const entry of missingHashTargets) console.error(`  missing ${entry.hash} on ${entry.path}`);
  process.exit(1);
}
