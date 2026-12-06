#!/usr/bin/env node
/**
 * apps/web/scripts/scroll-sequence.mjs
 *
 * A scroll-sequence capture: viewport frames at fixed scroll offsets from the
 * top of the page through the collection, so the hero → marquee → collection
 * handover can be read as a sequence instead of one full-page stitch.
 *
 * Usage against a running production server:
 *   BASE_URL=http://localhost:3109 OUT_DIR=../../../docs/design-shots/v11/scroll \
 *     node scripts/scroll-sequence.mjs
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3100';
const OUT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  process.env['OUT_DIR'] ?? '../../../docs/design-shots/v11/scroll',
);
const WIDTH = Number(process.env['WIDTH'] ?? 1440);

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: WIDTH, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 120_000 });
await page.waitForTimeout(600);

/**
 * Frames are named for what they show, not for a raw offset: the hero held,
 * the hero handing over, the marquee band, the collection statement entering,
 * and the collection photograph held.
 */
const FRAMES = [
  ['00-hero-held', 0],
  ['01-hero-exit', 0.45],
  ['02-hero-to-marquee', 0.9],
  ['03-collection-enter', 1.35],
  ['04-collection-statement', 1.8],
  ['05-collection-held', 2.6],
];

for (const [name, viewportHeights] of FRAMES) {
  await page.evaluate((vh) => {
    window.scrollTo(0, Math.round(vh * window.innerHeight));
  }, viewportHeights);
  await page.waitForTimeout(450);
  const file = path.join(OUT, `${name}-${WIDTH}.png`);
  await page.screenshot({ path: file });
  console.log(path.relative(process.cwd(), file).replaceAll('\\', '/'));
}

await browser.close();
