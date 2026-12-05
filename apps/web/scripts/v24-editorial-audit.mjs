#!/usr/bin/env node
/**
 * apps/web/scripts/v24-editorial-audit.mjs
 *
 * The v24 gate. Every number comes from the built site.
 *
 * For each changed storefront route at 320, 390, 768 and 1440 it records:
 *   - axe-core WCAG 2.0/2.1/2.2 A+AA violations
 *   - horizontal overflow (document and body)
 *   - console and page errors
 *   - the rendered H1 and the page height
 * and captures a full-page screenshot at 390, 768 and 1440 into
 * docs/design-shots/v24.
 *
 * Usage (production server, DATABASE_URL empty):
 *   next start -p 3240
 *   BASE_URL=http://localhost:3240 node apps/web/scripts/v24-editorial-audit.mjs
 *   ONLY=home WIDTHS=390 node apps/web/scripts/v24-editorial-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3240';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v24');
const axePath = path.resolve(here, '../node_modules/axe-core/axe.min.js');
const AXE = readFileSync(axePath, 'utf8');
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WIDTHS = (process.env['WIDTHS'] ?? '320,390,768,1440')
  .split(',')
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isFinite(value) && value > 0);
const SHOT_WIDTHS = [390, 768, 1440];
const ONLY = (process.env['ONLY'] ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter((value) => value.length > 0);
const CHANNEL = process.env['BROWSER_CHANNEL'] ?? 'chrome';

const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'gemstones', path: '/gemstones' },
  { name: 'jewellery', path: '/jewellery' },
  { name: 'variety', path: '/tanzanite' },
  { name: 'variety-pairs', path: '/tanzanite-pairs' },
  { name: 'variety-rings', path: '/tanzanite-rings' },
  { name: 'colour', path: '/colour/blue' },
  { name: 'search', path: '/search?q=tanzanite' },
  { name: 'settings', path: '/settings' },
  { name: 'product', path: '/products/merelani-cushion-tanzanite-2-84ct' },
  { name: 'setting', path: '/settings/SET-BEZEL-SIGNET-02' },
].filter((route) => ONLY.length === 0 || ONLY.includes(route.name));

mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: CHANNEL, headless: true });
const results = [];

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({
      viewport: { width, height: width >= 1024 ? 900 : width >= 768 ? 1024 : 844 },
      deviceScaleFactor: 1,
      locale: 'en-US',
      reducedMotion: 'no-preference',
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 220));
    });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message.slice(0, 220)));

    let status = null;
    try {
      const response = await page.goto(BASE + route.path, { waitUntil: 'networkidle', timeout: 90000 });
      status = response === null ? null : response.status();
    } catch (error) {
      errors.push('NAV ' + String(error.message).slice(0, 200));
    }
    await page.waitForTimeout(700);

    await page.evaluate(async () => {
      const step = Math.max(280, Math.round(window.innerHeight * 0.8));
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 70));
      }
      window.scrollTo(0, 0);
      document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
        img.loading = 'eager';
      });
      await Promise.all(
        Array.from(document.images).map((img) => (img.decode ? img.decode().catch(() => undefined) : undefined)),
      );
    });
    await page.waitForTimeout(1200);

    const geometry = await page.evaluate(() => {
      const doc = document.documentElement;
      const offenders = [];
      if (doc.scrollWidth > doc.clientWidth) {
        document.querySelectorAll('body *').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (r.right > doc.clientWidth + 1 || r.left < -1) {
            offenders.push({
              tag: el.tagName.toLowerCase(),
              cls: (el.className || '').toString().slice(0, 70),
              left: Math.round(r.left),
              right: Math.round(r.right),
            });
          }
        });
      }
      // The shell clips overflow, so the document metric alone cannot see a
      // wide band that has slid off the edge. Check the editorial primitives
      // against the viewport directly.
      const clipped = [];
      document.querySelectorAll('.mp-grid, .ed-band, .ed-pair, .ed-strip, .mh-explorer').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.left < -1 || r.right > doc.clientWidth + 1) {
          clipped.push({
            cls: (el.className || '').toString().slice(0, 60),
            left: Math.round(r.left),
            right: Math.round(r.right),
          });
        }
      });
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        overflow: doc.scrollWidth - doc.clientWidth,
        bodyOverflow: document.body.scrollWidth - doc.clientWidth,
        height: doc.scrollHeight,
        h1: document.querySelector('h1')?.textContent?.trim().slice(0, 90) ?? null,
        offenders: offenders.slice(0, 8),
        clipped: clipped.slice(0, 8),
      };
    });

    await page.addScriptTag({ content: AXE });
    const axe = await page.evaluate(async (tags) => {
      const runner = window.axe;
      const out = await runner.run(document, {
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations'],
      });
      return out.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.length,
        target: violation.nodes[0]?.target ?? null,
      }));
    }, WCAG_TAGS);

    let shot = null;
    if (SHOT_WIDTHS.includes(width)) {
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: path.join(OUT_DIR, `${route.name}-${width}-fold.jpg`),
          type: 'jpeg',
          quality: 86,
          fullPage: false,
          timeout: 60000,
        });
      }
      shot = `v24/${route.name}-${width}.jpg`;
      await page.screenshot({
        path: path.join(OUT_DIR, `${route.name}-${width}.jpg`),
        type: 'jpeg',
        quality: 86,
        fullPage: true,
        timeout: 120000,
      });
    }

    results.push({
      route: route.name,
      path: route.path,
      width,
      status,
      ...geometry,
      axe,
      axeCount: axe.reduce((total, item) => total + item.nodes, 0),
      consoleErrors: errors,
      shot,
    });

    console.log(
      `${route.name.padEnd(15)} ${String(width).padStart(4)}  status ${status}  overflow ${geometry.overflow}  clipped ${geometry.clipped.length}  axe ${axe.reduce((t, i) => t + i.nodes, 0)}  errors ${errors.length}`,
    );
    await ctx.close();
  }
}

writeFileSync(
  path.join(OUT_DIR, 'audit.json'),
  JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), widths: WIDTHS, results }, null, 2),
);

const fails = results.filter(
  (row) => row.axeCount > 0 || row.overflow !== 0 || row.consoleErrors.length > 0 || row.status !== 200 || row.clipped.length > 0,
);
await browser.close();

if (fails.length > 0) {
  console.error(`\n${fails.length} failing row(s):`);
  for (const row of fails) {
    console.error(
      `  ${row.route}@${row.width}: status=${row.status} overflow=${row.overflow} clipped=${row.clipped.length} axe=${row.axeCount} errors=${row.consoleErrors.length}`,
    );
  }
  process.exit(1);
}
console.log('\nv24 audit: clean');
