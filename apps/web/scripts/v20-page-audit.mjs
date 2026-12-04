#!/usr/bin/env node
/**
 * apps/web/scripts/v20-page-audit.mjs
 *
 * The Phase 5 gate for the editorial and trust surfaces. Every number comes
 * from the built site; nothing is inferred from the source.
 *
 * The eleven converted routes are measured in every state they can render
 * without a database, at 320, 390, 768 and 1440:
 *
 *   the index pages                    as published
 *   the five leaf pages                as published
 *   the six honest empty states        an address with no content record
 *   contact error / contact sent       the shared Notice, both tones
 *   unsubscribe sent                   the one calm confirmation
 *
 * The two forms are already client islands; their requests are answered by
 * this script's fixtures through `page.route`, so the error and success
 * states are measured without a lead store. No customer, price or order is
 * reproduced.
 *
 * Usage (production server, DATABASE_URL empty):
 *   next start -p 3220
 *   BASE_URL=http://localhost:3220 node apps/web/scripts/v20-page-audit.mjs
 *   ONLY=about,contact WIDTHS=390 SHOTS=0 node apps/web/scripts/v20-page-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3220';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v20');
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
const ONLY = (process.env['ONLY'] ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter((value) => value.length > 0);
const CHANNEL = process.env['BROWSER_CHANNEL'];

/* ── states ───────────────────────────────────────────────────────────────── */

const STATES = [
  { name: 'about', path: '/about' },
  { name: 'about-leaf', path: '/about/provenance' },
  { name: 'about-empty', path: '/about/not-yet-published' },
  { name: 'blog', path: '/blog' },
  { name: 'blog-leaf', path: '/blog/field-notes-merelani-block-d-2026' },
  { name: 'blog-empty', path: '/blog/not-yet-published' },
  { name: 'education', path: '/education' },
  { name: 'education-leaf', path: '/education/gemology/tanzanite-trichroism' },
  { name: 'education-empty', path: '/education/not-yet-published' },
  { name: 'policy', path: '/policy' },
  { name: 'policy-leaf', path: '/policy/shipping-and-returns' },
  { name: 'policy-empty', path: '/policy/not-yet-published' },
  { name: 'showrooms', path: '/showrooms' },
  { name: 'showroom-leaf', path: '/showrooms/geneva' },
  { name: 'showroom-empty', path: '/showrooms/not-yet-published' },
  { name: 'contact', path: '/contact' },
  { name: 'contact-sent', path: '/contact', advance: 'contact-sent' },
  { name: 'contact-error', path: '/contact', advance: 'contact-error' },
  { name: 'financing', path: '/financing' },
  { name: 'protection-plan', path: '/protection-plan' },
  { name: 'unsubscribe', path: '/unsubscribe' },
  { name: 'unsubscribe-sent', path: '/unsubscribe', advance: 'unsubscribe-sent' },
].filter((state) => ONLY.length === 0 || ONLY.includes(state.name));

mkdirSync(OUT_DIR, { recursive: true });

const installFixtures = async (page, state) => {
  if (state.advance === 'contact-sent') {
    await page.route('**/api/fresh/leads', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 1 }) }),
    );
  }

  if (state.advance === 'contact-error') {
    await page.route('**/api/fresh/leads', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Test: the request was not accepted.' }),
      }),
    );
  }

  if (state.advance === 'unsubscribe-sent') {
    await page.route('**/api/fresh/leads/unsubscribe', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    );
  }
};

const advance = async (page, state) => {
  if (state.advance === undefined) return;

  if (state.advance === 'unsubscribe-sent') {
    await page.getByLabel('Email address').fill('reader@example.invalid');
    await page.getByRole('button', { name: 'Unsubscribe', exact: true }).click();
  } else {
    await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
    await page.getByLabel('Email', { exact: true }).fill('visitor@example.invalid');
    await page.getByRole('button', { name: 'Request a viewing' }).click();
  }

  await page.waitForSelector('.mi-notice', { timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
};

/* ── measurement ──────────────────────────────────────────────────────────── */

const MEASURE = () => {
  const round = (value) => Math.round(value * 10) / 10;
  const root = document.documentElement;
  const text = (element) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  const clipped = [
    ...document.querySelectorAll(
      '.mp-page, .mp-plate, .mp-masthead, .mp-section, .mp-editorial, .mp-editorial__column, .mp-editorial__aside, .mp-prose, .mp-card, .mp-ecard__band, .mp-form, .mp-panel, .mp-ledger__row, .mp-aside, .mp-taxon, .mp-taxon-list, .mp-state, .mp-deflist, .mp-next',
    ),
  ]
    .filter((element) => {
      const style = getComputedStyle(element);
      const scrollable = /auto|scroll/.test(`${style.overflowX} ${style.overflowY}`);
      return !scrollable && element.scrollWidth > element.clientWidth + 4;
    })
    .slice(0, 8)
    .map((element) => ({
      selector: `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]}`,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));

  const smallTargets = [...document.querySelectorAll('.mp-page a[href], .mp-page button, .mp-page select, .mp-page input, .mp-page textarea')]
    .filter((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        box.width > 0 &&
        box.height > 0 &&
        (round(box.width) < 44 || round(box.height) < 44)
      );
    })
    .slice(0, 40)
    .map((element) => ({
      tag: element.tagName.toLowerCase(),
      text: text(element).slice(0, 40),
      w: round(element.getBoundingClientRect().width),
      h: round(element.getBoundingClientRect().height),
      /* WCAG 2.5.8 exempts a target that sits inline in a sentence: its size
         is bounded by the line-height of the text around it. Those links are
         recorded, never counted as a failure. */
      inline: getComputedStyle(element).display === 'inline',
    }));

  const prose = document.querySelector('.mp-prose');

  /* The measure, in characters: one `ch` box is inserted in the same font and
     the reading column's width is divided by it. `ch` is the width of "0". */
  const measureCh = (() => {
    if (prose === null) return null;
    const probe = document.createElement('span');
    probe.style.display = 'inline-block';
    probe.style.width = '1ch';
    probe.style.height = '0';
    prose.appendChild(probe);
    const unit = probe.getBoundingClientRect().width;
    probe.remove();
    if (unit === 0) return null;
    return round(prose.getBoundingClientRect().width / unit);
  })();

  const lead = prose?.querySelector('.mp-prose__lead') ?? null;
  const firstParagraph = prose?.querySelector('p') ?? null;
  const firstH2 = prose?.querySelector('h2') ?? null;
  const nextTitle = document.querySelector('.mp-next__title');
  const ledgerName = document.querySelector('.mp-ledger__name');

  const cards = [...document.querySelectorAll('.mp-card--editorial')];
  const ecardAnchors = cards.map((card) => card.querySelectorAll('a').length);

  const links = [...document.querySelectorAll('.mp-page a[href]')]
    .map((anchor) => anchor.getAttribute('href'))
    .filter((href) => href !== null);

  return {
    documentWidth: root.scrollWidth,
    viewportWidth: window.innerWidth,
    overflow: Math.max(0, root.scrollWidth - window.innerWidth),
    clipped,
    smallTargets,
    shells: {
      page: document.querySelectorAll('.mp-page').length,
      plate: document.querySelectorAll('.mp-plate').length,
      masthead: document.querySelectorAll('.mp-masthead').length,
      sectionHeader: document.querySelectorAll('.mp-section').length,
      editorial: document.querySelectorAll('.mp-editorial').length,
      column: document.querySelectorAll('.mp-editorial__column').length,
      prose: document.querySelectorAll('.mp-prose').length,
      ecard: cards.length,
      ledger: document.querySelectorAll('.mp-ledger').length,
      panel: document.querySelectorAll('.mp-panel').length,
      state: document.querySelectorAll('.mp-state').length,
      aside: document.querySelectorAll('.mp-aside').length,
      notice: document.querySelectorAll('.mi-notice').length,
      form: document.querySelectorAll('.mp-form').length,
      taxon: document.querySelectorAll('.mp-taxon').length,
    },
    h1: [...document.querySelectorAll('h1')].map((element) => text(element).slice(0, 90)),
    h1Count: document.querySelectorAll('h1').length,
    mains: document.querySelectorAll('main').length,
    crumbsCurrent: document.querySelectorAll('.mp-crumbs [aria-current="page"]').length,
    proseMeasureCh: measureCh,
    leadFontSize: lead === null ? null : getComputedStyle(lead).fontSize,
    bodyFontSize: prose === null ? null : getComputedStyle(prose).fontSize,
    typeScale: {
      h1: document.querySelector('h1') === null ? null : getComputedStyle(document.querySelector('h1')).fontSize,
      proseH2: firstH2 === null ? null : getComputedStyle(firstH2).fontSize,
      proseParagraph: firstParagraph === null ? null : getComputedStyle(firstParagraph).fontSize,
      nextTitle: nextTitle === null ? null : getComputedStyle(nextTitle).fontSize,
      ledgerName: ledgerName === null ? null : getComputedStyle(ledgerName).fontSize,
    },
    ecardAnchors,
    links,
    brokenImages: [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.getAttribute('src')),
  };
};

const stabilise = async (page) => {
  await page.evaluate(async () => {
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
      await new Promise((resolve) => setTimeout(resolve, 45));
    }
    window.scrollTo(0, 0);
    await new Promise((resolve) => setTimeout(resolve, 250));

    /* The demo notice is a required, fixed element. A full-page capture
       stretches the frame, so pin it to the last 110 px. */
    const badge = document.querySelector('.demo-content-badge');
    if (badge !== null && getComputedStyle(badge).position === 'fixed') {
      badge.style.position = 'absolute';
      badge.style.top = `${document.documentElement.scrollHeight - 110}px`;
      badge.style.bottom = 'auto';
    }
  });
};

const axeRun = async (page) =>
  page.evaluate(async (tags) => {
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations', 'incomplete'],
    });
    return {
      violations: result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.length,
        targets: violation.nodes.slice(0, 4).map((node) => node.target.join(' ')),
      })),
      incomplete: result.incomplete.reduce((total, entry) => total + entry.nodes.length, 0),
    };
  }, WCAG_TAGS);

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const results = [];
const consoleErrors = [];

for (const state of STATES) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: width < 700 ? 844 : 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await installFixtures(page, state);

    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text().slice(0, 240));
    });
    page.on('pageerror', (error) => errors.push(String(error).slice(0, 240)));

    const response = await page.goto(`${BASE}${state.path}`, {
      waitUntil: 'networkidle',
      timeout: 90_000,
    });

    await advance(page, state);

    await page.addScriptTag({ content: AXE });
    const axe = await axeRun(page);
    const measurement = await page.evaluate(MEASURE);
    const axeNodes = axe.violations.reduce((total, violation) => total + violation.nodes, 0);

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      await stabilise(page);
      const captureHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.min(captureHeight, 16000) });
      await page.waitForTimeout(350);
      await page.screenshot({
        path: path.join(OUT_DIR, `${state.name}-${width}.png`),
        animations: 'disabled',
      });
    }

    results.push({
      state: state.name,
      path: state.path,
      width,
      status: response?.status() ?? 0,
      consoleErrors: errors,
      axeViolations: axe.violations,
      axeNodes,
      axeIncomplete: axe.incomplete,
      ...measurement,
    });

    if (errors.length > 0) consoleErrors.push({ state: state.name, width, errors });
    await context.close();
  }
}

await browser.close();

const uniqueLinks = [...new Set(results.flatMap((entry) => entry.links))].sort();
const proseStates = results.filter((entry) => entry.proseMeasureCh !== null);

const summary = {
  base: BASE,
  widths: WIDTHS,
  states: STATES.length,
  pageLoads: results.length,
  statuses: [...new Set(results.map((entry) => entry.status))],
  axeNodes: results.reduce((total, entry) => total + entry.axeNodes, 0),
  axeViolations: results.flatMap((entry) =>
    entry.axeViolations.map((violation) => ({
      state: entry.state,
      width: entry.width,
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes,
      targets: violation.targets,
    })),
  ),
  axeIncomplete: results.reduce((total, entry) => total + entry.axeIncomplete, 0),
  overflowMax: Math.max(0, ...results.map((entry) => entry.overflow)),
  overflowStates: results.filter((entry) => entry.overflow > 0).map(({ state, width, overflow }) => ({ state, width, overflow })),
  clippedContainers: results.reduce((total, entry) => total + entry.clipped.length, 0),
  clippedDetail: results.flatMap((entry) =>
    entry.clipped.map((clipped) => ({ state: entry.state, width: entry.width, ...clipped })),
  ),
  consoleErrorCount: consoleErrors.reduce((total, entry) => total + entry.errors.length, 0),
  brokenImages: results.reduce((total, entry) => total + entry.brokenImages.length, 0),
  h1Counts: [...new Set(results.map((entry) => entry.h1Count))],
  duplicateH1: results
    .filter((entry) => entry.h1Count !== 1)
    .map(({ state, width, h1 }) => ({ state, width, h1 })),
  mainCounts: [...new Set(results.map((entry) => entry.mains))],
  smallTargets: results.flatMap((entry) =>
    entry.smallTargets.map((target) => ({ state: entry.state, width: entry.width, ...target })),
  ),
  smallTargetsBelow24: results.reduce(
    (total, entry) =>
      total +
      entry.smallTargets.filter((target) => target.inline !== true && (target.w < 24 || target.h < 24)).length,
    0,
  ),
  inlineTextTargets: results.reduce(
    (total, entry) => total + entry.smallTargets.filter((target) => target.inline === true).length,
    0,
  ),
  proseMeasureMax: Math.max(0, ...proseStates.map((entry) => entry.proseMeasureCh ?? 0)),
  proseMeasureMinWide: Math.min(
    1000,
    ...proseStates.filter((entry) => entry.width >= 1024).map((entry) => entry.proseMeasureCh ?? 0),
  ),
  proseMeasureDetail: proseStates.map(({ state, width, proseMeasureCh }) => ({ state, width, proseMeasureCh })),
  leadTreatmentFailures: results
    .filter((entry) => entry.leadFontSize !== null)
    .filter((entry) => Number.parseFloat(entry.leadFontSize) <= Number.parseFloat(entry.bodyFontSize ?? '0'))
    .map(({ state, width, leadFontSize, bodyFontSize }) => ({ state, width, leadFontSize, bodyFontSize })),
  ecardAnchorFailures: results
    .flatMap((entry) => entry.ecardAnchors.map((count) => ({ state: entry.state, width: entry.width, count })))
    .filter((entry) => entry.count !== 1),
  crumbsCurrentFailures: results
    .filter((entry) => entry.crumbsCurrent !== 1)
    .map(({ state, width, crumbsCurrent }) => ({ state, width, crumbsCurrent })),
  typeScale: Object.fromEntries(
    STATES.map((state) => {
      const wide = results.find((entry) => entry.state === state.name && entry.width === 1440);
      return [state.name, wide?.typeScale ?? null];
    }),
  ),
  shells: Object.fromEntries(
    STATES.map((state) => {
      const first = results.find((entry) => entry.state === state.name);
      return [state.name, first?.shells ?? null];
    }),
  ),
  uniqueLinks,
  internalLinks: uniqueLinks.filter((href) => href.startsWith('/')),
  nonInternalLinks: uniqueLinks.filter((href) => !href.startsWith('/')),
};

writeFileSync(path.join(OUT_DIR, 'audit.json'), JSON.stringify({ summary, consoleErrors, results }, null, 2));

console.log(JSON.stringify(summary, null, 2));
