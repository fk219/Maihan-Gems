#!/usr/bin/env node
/**
 * apps/web/scripts/v17-page-audit.mjs
 *
 * The Phase 2 gate for the shared page theme. Every number comes from the
 * built site; nothing is inferred from the source.
 *
 * Per route and width it records:
 *   - HTTP status and console errors;
 *   - axe violations for WCAG 2.0/2.1/2.2 A+AA (nodes, not rules);
 *   - document horizontal overflow in px;
 *   - the shared shells actually present (.mp-page, .mp-shell, .mp-plate,
 *     .mp-masthead, .mp-section, .mp-card) and any route that invented a
 *     header instead;
 *   - the legacy card (`.mh-card`) count, which must be zero;
 *   - broken images, and images inside a card without a 4:5 box;
 *   - clipped layout containers;
 *   - the in-page anchors the storefront header links to.
 *
 * /shop is measured three times per width, once per tab, because each panel is
 * a different document state.
 *
 * Usage (production server, DATABASE_URL empty):
 *   BASE_URL=http://localhost:3217 node apps/web/scripts/v17-page-audit.mjs
 *   WIDTHS=320,390,768,1440 SHOTS=0 node apps/web/scripts/v17-page-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3217';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v17');
const axePath = path.resolve(here, '../node_modules/axe-core/axe.min.js');
const AXE = readFileSync(axePath, 'utf8');
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WIDTHS = (process.env['WIDTHS'] ?? '320,390,768,1440')
  .split(',')
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isFinite(value) && value > 0);
const SHOT_WIDTHS = (process.env['SHOT_WIDTHS'] ?? '390,1440')
  .split(',')
  .map((value) => Number(value.trim()));
const SHOTS = process.env['SHOTS'] !== '0';
/* Undefined runs Playwright's bundled Chromium. Set BROWSER_CHANNEL=chrome (or
   msedge) to audit on an installed channel when the bundled build is absent. */
const CHANNEL = process.env['BROWSER_CHANNEL'];

const ROUTES = [
  {
    name: 'settings',
    url: '/settings',
    anchors: ['ring-settings', 'necklace-settings', 'earring-settings', 'three-stone-settings', 'settings-all'],
  },
  { name: 'pairs', url: '/pairs', anchors: [] },
  { name: 'shop', url: '/shop', anchors: [] },
  { name: 'browse', url: '/browse', anchors: [] },
  { name: 'design-your-own', url: '/design-your-own', anchors: ['dyoj-studio'] },
  { name: 'card-preview', url: '/card-preview', anchors: [] },
];

const SHOP_TABS = ['mp-shop-tab-stones', 'mp-shop-tab-pairs', 'mp-shop-tab-settings'];

mkdirSync(OUT_DIR, { recursive: true });

const MEASURE = (anchors) => {
  const round = (value) => Math.round(value * 10) / 10;
  const root = document.documentElement;
  const cards = [...document.querySelectorAll('.mp-card')];
  const brokenImages = [...document.images]
    .filter((img) => img.complete && img.naturalWidth === 0)
    .map((img) => img.getAttribute('src'));
  const cardImages = cards
    .map((card) => card.querySelector('.mp-card__media'))
    .filter((media) => media !== null)
    .map((media) => {
      const rect = media.getBoundingClientRect();
      return { ratio: round(rect.width / Math.max(rect.height, 1)), width: round(rect.width) };
    })
    .filter((image) => image.width > 1);

  const clipped = [
    ...document.querySelectorAll(
      '.mp-page, .mp-plate, .mp-masthead, .mp-section, .mp-card, .mp-state, .mp-taxon, .mp-step, .mp-tabs, .mp-grid',
    ),
  ]
    .filter((element) => {
      const style = getComputedStyle(element);
      const scrollable = /auto|scroll/.test(`${style.overflowX} ${style.overflowY}`);
      return !scrollable && element.scrollWidth > element.clientWidth + 4;
    })
    .slice(0, 6)
    .map((element) => ({
      selector: `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]}`,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));

  const missingAnchors = anchors.filter((id) => document.getElementById(id) === null);

  return {
    documentWidth: root.scrollWidth,
    viewportWidth: window.innerWidth,
    overflow: Math.max(0, root.scrollWidth - window.innerWidth),
    clipped,
    missingAnchors,
    shells: {
      page: document.querySelectorAll('.mp-page').length,
      shell: document.querySelectorAll('.mp-shell').length,
      plate: document.querySelectorAll('.mp-plate').length,
      masthead: document.querySelectorAll('.mp-masthead').length,
      hero: document.querySelectorAll('.mp-hero').length,
      sectionHeader: document.querySelectorAll('.mp-section').length,
      empty: document.querySelectorAll('.mp-state').length,
    },
    legacyCards: document.querySelectorAll('.mh-card').length,
    headerInvented:
      document.querySelector('.mp-masthead') === null &&
      document.querySelector('.mp-hero') === null &&
      document.querySelector('.mp-page') !== null,
    cards: cards.length,
    cardImages,
    cardsWithoutRatio: cardImages.filter((image) => image.ratio < 0.7 || image.ratio > 0.9).length,
    brokenImages,
    h1: [...document.querySelectorAll('h1')].map((el) =>
      el.textContent.replace(/\s+/g, ' ').trim().slice(0, 90),
    ),
    tablist: document.querySelectorAll('[role="tablist"]').length,
  };
};

const stabilise = async (page, width) => {
  const viewportHeight = width < 700 ? 844 : 900;
  await page.evaluate(
    async ({ vh }) => {
      const style = document.createElement('style');
      style.textContent =
        '.mh15-varieties__track{animation:none !important}.mh15-varieties__list--echo{display:none !important}';
      document.head.appendChild(style);

      const hero = document.querySelector('[data-section="hero"]');
      if (hero !== null) {
        hero.style.height = `${vh}px`;
        hero.style.minHeight = '0';
      }

      const badge = document.querySelector('.demo-content-badge');
      if (badge !== null && getComputedStyle(badge).position === 'fixed') {
        badge.style.position = 'absolute';
        badge.style.top = `${vh - 120}px`;
        badge.style.bottom = 'auto';
      }

      const images = [...document.images];
      for (const image of images) image.loading = 'eager';
      await Promise.all(
        images.map((image) =>
          image.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                image.addEventListener('load', resolve, { once: true });
                image.addEventListener('error', resolve, { once: true });
              }),
        ),
      );

      const height = document.documentElement.scrollHeight;
      for (let y = 0; y < height; y += 500) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      window.scrollTo(0, 0);
      await new Promise((resolve) => setTimeout(resolve, 300));
    },
    { vh: viewportHeight },
  );
};

const axeRun = async (page) =>
  page.evaluate(async (tags) => {
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations'],
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, 4).map((node) => node.target.join(' ')),
    }));
  }, WCAG_TAGS);

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const results = [];
const consoleErrors = [];

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: width < 700 ? 844 : 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text().slice(0, 240));
    });
    page.on('pageerror', (error) => errors.push(String(error).slice(0, 240)));

    const response = await page.goto(`${BASE}${route.url}`, {
      waitUntil: 'networkidle',
      timeout: 90_000,
    });
    await page.addScriptTag({ content: AXE });

    const states = [];
    const tabIds = route.name === 'shop' ? SHOP_TABS : [null];

    for (const tabId of tabIds) {
      if (tabId !== null) {
        await page.click(`#${tabId}`);
        await page.waitForTimeout(250);
      }
      const axe = await axeRun(page);
      const measurement = await page.evaluate(MEASURE, route.anchors);
      states.push({
        state: tabId ?? 'default',
        axe,
        axeNodes: axe.reduce((total, violation) => total + violation.nodes, 0),
        ...measurement,
      });
    }

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      /* The shop capture shows the default panel, not whichever tab the
         measurement loop finished on. */
      if (route.name === 'shop') {
        await page.click(`#${SHOP_TABS[0]}`);
        await page.waitForTimeout(250);
      }
      await stabilise(page, width);
      const captureHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.min(captureHeight, 16000) });
      await page.waitForTimeout(500);

      await page.screenshot({
        path: path.join(OUT_DIR, `${route.name}-${width}.png`),
        animations: 'disabled',
      });
    }

    results.push({
      route: route.name,
      url: route.url,
      width,
      status: response?.status() ?? 0,
      consoleErrors: errors,
      states,
    });

    if (errors.length > 0) consoleErrors.push({ route: route.name, width, errors });
    await context.close();
  }
}

/* ── the card state sheet (unchanged card, captured as a regression) ─────── */
if (SHOTS) {
  for (const width of SHOT_WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: width < 700 ? 844 : 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto(`${BASE}/card-preview`, { waitUntil: 'networkidle', timeout: 90_000 });

    const cards = page.locator('.mp-card');
    const count = await cards.count();
    const shots = [];

    await page.evaluate(() =>
      document.querySelectorAll('.demo-content-badge').forEach((el) => {
        /** @type {HTMLElement} */ (el).style.display = 'none';
      }),
    );

    const clip = async (locator, file) => {
      await locator.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      await locator.screenshot({ path: path.join(OUT_DIR, file), animations: 'disabled' });
      shots.push(file);
    };

    if (count >= 1) await clip(cards.nth(0), `card-default-${width}.png`);
    if (count >= 2) await clip(cards.nth(1), `card-badge-${width}.png`);
    if (count >= 3) await clip(cards.nth(2), `card-no-image-${width}.png`);

    writeFileSync(
      path.join(OUT_DIR, `card-states-${width}.json`),
      JSON.stringify({ width, cards: count, shots }, null, 2),
    );
    await context.close();
  }
}

await browser.close();

const flat = results.flatMap((entry) =>
  entry.states.map((state) => ({ route: entry.route, width: entry.width, status: entry.status, ...state })),
);

const summary = {
  base: BASE,
  widths: WIDTHS,
  routes: ROUTES.length,
  pageLoads: results.length,
  measuredStates: flat.length,
  statuses: [...new Set(results.map((entry) => entry.status))],
  axeNodes: flat.reduce((total, entry) => total + (entry.axeNodes ?? 0), 0),
  axeViolations: flat.flatMap((entry) =>
    (entry.axe ?? []).map((violation) => ({
      route: entry.route,
      width: entry.width,
      state: entry.state,
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes,
      targets: violation.targets,
    })),
  ),
  overflowMax: Math.max(0, ...flat.map((entry) => entry.overflow ?? 0)),
  clippedContainers: flat.reduce((total, entry) => total + (entry.clipped?.length ?? 0), 0),
  clippedDetail: flat.flatMap((entry) =>
    (entry.clipped ?? []).map((clipped) => ({ route: entry.route, width: entry.width, ...clipped })),
  ),
  missingAnchors: flat.filter((entry) => (entry.missingAnchors ?? []).length > 0),
  consoleErrorCount: consoleErrors.reduce((total, entry) => total + entry.errors.length, 0),
  cardsWithoutRatio: flat.reduce((total, entry) => total + (entry.cardsWithoutRatio ?? 0), 0),
  brokenImages: flat.reduce((total, entry) => total + (entry.brokenImages?.length ?? 0), 0),
  legacyCards: flat.reduce((total, entry) => total + (entry.legacyCards ?? 0), 0),
  headersInvented: flat.filter((entry) => entry.headerInvented === true).length,
  mastheadsMissing: flat.filter((entry) => (entry.shells?.masthead ?? 0) < 1).length,
  h1Counts: [...new Set(flat.map((entry) => entry.h1.length))],
  cards: flat.reduce((total, entry) => total + (entry.cards ?? 0), 0),
};

writeFileSync(
  path.join(OUT_DIR, 'audit.json'),
  JSON.stringify({ summary, consoleErrors, results }, null, 2),
);

console.log(JSON.stringify(summary, null, 2));
