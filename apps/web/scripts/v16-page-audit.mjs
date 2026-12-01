#!/usr/bin/env node
/**
 * apps/web/scripts/v16-page-audit.mjs
 *
 * The v16 gate for the shared page theme. Every number comes from the built
 * site; nothing is inferred from the source.
 *
 * Per route and width it records:
 *   - HTTP status and console errors;
 *   - axe violations for WCAG 2.0/2.1/2.2 A+AA (nodes, not rules);
 *   - document horizontal overflow in px;
 *   - the shared shells actually present (.mp-shell, .mp-plate, .mp-masthead,
 *     .mp-card) and any route that invented a header instead;
 *   - broken images, and images inside a card without a 4:5 box;
 *   - a full-page screenshot at 390 and 1440 into docs/design-shots/v16.
 *
 * /card-preview also yields the card state sheet: default, badge, no image,
 * hover and focus.
 *
 * Usage (production server, DATABASE_URL empty):
 *   BASE_URL=http://localhost:3216 node apps/web/scripts/v16-page-audit.mjs
 *   WIDTHS=320,390,768,1440 SHOTS=0 node apps/web/scripts/v16-page-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3216';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v16');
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

const ROUTES = [
  { name: 'home', url: '/' },
  { name: 'gemstones', url: '/gemstones' },
  { name: 'varieties', url: '/varieties' },
  { name: 'jewellery', url: '/jewellery' },
  { name: 'variety-tanzanite', url: '/varieties/tanzanite' },
  { name: 'variety-pairs', url: '/tanzanite-pairs' },
  { name: 'variety-rings', url: '/tanzanite-rings' },
  { name: 'colour-blue', url: '/colour/blue' },
  { name: 'search', url: '/search?q=sapphire' },
  { name: 'favorites', url: '/favorites' },
  { name: 'compare', url: '/compare' },
  { name: 'product', url: '/products/ratnapura-cornflower-blue-sapphire-2-04ct' },
  { name: 'setting', url: '/settings/SET-ARCH-SOL-01' },
  { name: 'card-preview', url: '/card-preview' },
];

mkdirSync(OUT_DIR, { recursive: true });

const MEASURE = () => {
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
    /* A card inside a collapsed group (the marquee echo below 1024) has no
       box; it is not a layout failure. */
    .filter((image) => image.width > 1);
  const headerInvented =
    document.querySelector('.mp-masthead') === null &&
    document.querySelector('.mp-hero') === null &&
    document.querySelector('.mp-page') !== null;

  /* A layout container whose content is wider than its box, without being a
     deliberate scroll container, is clipped content: the failure a page-level
     scrollWidth check cannot see. */
  const clipped = [
    ...document.querySelectorAll(
      '.mp-hero, .mp-hero__body, .mp-hero__media, .mp-card, .mp-masthead, .mp-section, .mp-state, .mp-taxon',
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

  return {
    documentWidth: root.scrollWidth,
    viewportWidth: window.innerWidth,
    overflow: Math.max(0, root.scrollWidth - window.innerWidth),
    clipped,
    shells: {
      page: document.querySelectorAll('.mp-page').length,
      shell: document.querySelectorAll('.mp-shell').length,
      plate: document.querySelectorAll('.mp-plate').length,
      masthead: document.querySelectorAll('.mp-masthead').length,
      hero: document.querySelectorAll('.mp-hero').length,
      sectionHeader: document.querySelectorAll('.mp-section').length,
      empty: document.querySelectorAll('.mp-state').length,
    },
    headerInvented,
    cards: cards.length,
    cardImages,
    cardsWithoutRatio: cardImages.filter((image) => image.ratio < 0.7 || image.ratio > 0.9).length,
    brokenImages,
    h1: [...document.querySelectorAll('h1')].map((el) =>
      el.textContent.replace(/\s+/g, ' ').trim().slice(0, 90),
    ),
  };
};

const browser = await chromium.launch();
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
    const axe = await page.evaluate(
      async (tags) => {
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
      },
      WCAG_TAGS,
    );

    const measurement = await page.evaluate(MEASURE);

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      /* Capture stabilisation, in the spirit of v15's "park the marquee":
         - lazy images below the fold are forced eager and awaited, so a shot
           never shows empty plates the live page fills;
         - the 100svh hero is pinned to the live viewport height, because the
           tall capture frame would otherwise stretch it to the whole document;
         - the variety band's loop is stopped so the first card is not caught
           mid-pass;
         - the page is scrolled through once so every composited layer paints,
           then captured in one full-height frame.
         The shipped page keeps lazy loading, the hero's svh and the loop. */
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

          /* The demo notice is fixed to the live viewport's bottom. In the tall
             capture frame that would put it at the end of the document, so it
             is pinned to where a reader actually meets it. */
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
      axe,
      axeNodes: axe.reduce((total, violation) => total + violation.nodes, 0),
      ...measurement,
    });

    if (errors.length > 0) consoleErrors.push({ route: route.name, width, errors });
    await context.close();
  }
}

/* â”€â”€ the card state sheet â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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

    /* The demo badge is a fixed page notice; it is not part of the card. It is
       hidden for the element shots only, and the notice itself stays visible on
       every full-page capture. */
    await page.evaluate(() => document.querySelectorAll('.demo-content-badge').forEach((el) => {
      /** @type {HTMLElement} */ (el).style.display = 'none';
    }));

    const clip = async (locator, file) => {
      await locator.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      await locator.screenshot({ path: path.join(OUT_DIR, file), animations: 'disabled' });
      shots.push(file);
    };

    if (count >= 1) {
      await clip(cards.nth(0), `card-default-${width}.png`);
      await cards.nth(0).hover();
      await page.waitForTimeout(260);
      await clip(cards.nth(0), `card-hover-${width}.png`);
      await page.mouse.move(0, 0);
      await page.evaluate(() => {
        document.body.setAttribute('tabindex', '-1');
        document.body.focus();
      });
      let reached = false;
      for (let step = 0; step < 60; step += 1) {
        await page.keyboard.press('Tab');
        const onCard = await page.evaluate(() =>
          (document.activeElement?.className ?? '').toString().includes('mp-card__link'),
        );
        if (onCard) {
          reached = true;
          break;
        }
      }
      await page.waitForTimeout(420);
      const focusPaint = await page.evaluate(() => {
        const active = document.activeElement;
        if (active === null) return null;
        const style = getComputedStyle(active);
        return {
          tag: active.tagName,
          className: active.className,
          outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
          offset: style.outlineOffset,
        };
      });
      results.push({ route: 'card-focus', width, reachedByKeyboard: reached, focusPaint });
      /* The ring is painted outside the card's box, so the state shot is a
         padded clip rather than an element shot. */
      const box = await cards.nth(0).boundingBox();
      if (box !== null) {
        const pad = 10;
        await page.screenshot({
          path: path.join(OUT_DIR, `card-focus-first-${width}.png`),
          clip: {
            x: Math.max(0, box.x - pad),
            y: Math.max(0, box.y - pad),
            width: box.width + pad * 2,
            height: box.height + pad * 2,
          },
          animations: 'disabled',
        });
        shots.push(`card-focus-first-${width}.png`);
      }
    }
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

const summary = {
  base: BASE,
  widths: WIDTHS,
  routes: ROUTES.length,
  statuses: [...new Set(results.filter((entry) => entry.route !== 'card-focus').map((entry) => entry.status))],
  axeNodes: results.reduce((total, entry) => total + (entry.axeNodes ?? 0), 0),
  overflowMax: Math.max(0, ...results.map((entry) => entry.overflow ?? 0)),
  clippedContainers: results.reduce((total, entry) => total + (entry.clipped?.length ?? 0), 0),
  consoleErrorCount: consoleErrors.reduce((total, entry) => total + entry.errors.length, 0),
  cardsWithoutRatio: results.reduce((total, entry) => total + (entry.cardsWithoutRatio ?? 0), 0),
  brokenImages: results.reduce((total, entry) => total + (entry.brokenImages?.length ?? 0), 0),
};

writeFileSync(
  path.join(OUT_DIR, 'audit.json'),
  JSON.stringify({ summary, consoleErrors, results }, null, 2),
);

console.log(JSON.stringify(summary, null, 2));
