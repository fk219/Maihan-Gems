#!/usr/bin/env node
/**
 * apps/web/scripts/v24-initial-js.mjs
 *
 * The v24 "no new client JS" measurement, same method as
 * check-bundle-budgets.mjs and v20-initial-js.mjs: build-manifest
 * `rootMainFiles` plus the route's client-reference chunks, gzipped from the
 * exact file bytes.
 *
 * The home route is the gate: the editorial homepage replaced eight server
 * sections with one server component and added no client boundary.
 *
 * Usage (after `next build --webpack`, DATABASE_URL unset):
 *   node apps/web/scripts/v24-initial-js.mjs --json
 */
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const nextDir = join(webRoot, '.next');

const ROUTES = [
  '(storefront)',
  '(storefront)/gemstones',
  '(storefront)/jewellery',
  '(storefront)/[varietySlug]',
  '(storefront)/[varietySlug]-pairs',
  '(storefront)/[varietySlug]-rings',
  '(storefront)/colour/[colourSlug]',
  '(storefront)/search',
  '(storefront)/settings',
  '(storefront)/products/[productSlug]',
  '(storefront)/settings/[settingSku]',
];

const asJson = process.argv.includes('--json');

const buildManifestPath = join(nextDir, 'build-manifest.json');
if (!existsSync(buildManifestPath)) {
  console.error('v24-initial-js: no production build found. Run `next build --webpack` first.');
  process.exit(1);
}
const rootMainFiles = JSON.parse(readFileSync(buildManifestPath, 'utf8')).rootMainFiles ?? [];
if (rootMainFiles.length === 0) {
  console.error('v24-initial-js: build-manifest.json has an empty rootMainFiles');
  process.exit(1);
}

const gzipKb = (absolutePath) => gzipSync(readFileSync(absolutePath)).length / 1024;

const results = [];
for (const route of ROUTES) {
  const manifestPath = join(nextDir, 'server', 'app', route, 'page_client-reference-manifest.js');
  if (!existsSync(manifestPath)) {
    console.error(`v24-initial-js: no client-reference manifest for ${route}`);
    process.exit(1);
  }
  const raw = readFileSync(manifestPath, 'utf8');
  const referenced = [...raw.matchAll(/"(static\/chunks\/[^"]+\.js)"/g)].map((match) => match[1]);
  const unique = [...new Set([...rootMainFiles, ...referenced])].sort();
  let total = 0;
  for (const ref of unique) {
    const path = join(nextDir, decodeURIComponent(ref));
    if (existsSync(path)) total += gzipKb(path);
  }
  results.push({ route, initialJsGzipKb: Math.round(total * 10) / 10, chunks: unique.length, files: unique });
}

const totalKb = Math.round(results.reduce((sum, row) => sum + row.initialJsGzipKb, 0) * 10) / 10;

if (asJson) {
  console.log(JSON.stringify({ nextDir: '.next', totalKb, routes: results }, null, 2));
} else {
  console.log('Initial JS (rootMainFiles + route client chunks, gzip)\n');
  for (const row of results) {
    console.log(
      `${row.initialJsGzipKb.toFixed(1).padStart(7)} KB  ${String(row.chunks).padStart(2)} chunks  ${row.route}`,
    );
  }
  console.log(`\n${totalKb.toFixed(1).padStart(7)} KB  ${results.length}-route total`);
}
