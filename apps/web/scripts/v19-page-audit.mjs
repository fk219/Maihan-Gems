#!/usr/bin/env node
/**
 * apps/web/scripts/v19-page-audit.mjs
 *
 * The Phase 4 gate for the account and authentication surfaces. Every number
 * comes from the built site; nothing is inferred from the source.
 *
 * The five routes are measured at 320, 390, 768 and 1440 in every state they
 * can render without a database:
 *
 *   /account/**        signed in with data, signed in empty, unverified,
 *                      each section, and signed out (the in-place door)
 *   /account/login     the customer door
 *   /account/register  the registration door
 *   /admin/login       the console door
 *   /vendor/login      the partner door
 *
 * The account island reads `/api/fresh/auth/**` in the browser, so every data
 * state is answered by this script's fixtures through `page.route`. The
 * fixtures are obviously synthetic (`client@example.invalid`, `MH-TEST-0001`,
 * "Test loose stone"). No source record, price or customer is reproduced.
 *
 * Demo access is a server flag, so it cannot be turned on per page. The main
 * run measures the default (flag off); restart the server with
 * DEMO_LOGIN_ENABLED=true and run with `ONLY=admin-login,vendor-login
 * SHOT_SUFFIX=demo-on` for the flag-on evidence.
 *
 * Usage (production server, DATABASE_URL empty):
 *   next start -p 3219
 *   BASE_URL=http://localhost:3219 node apps/web/scripts/v19-page-audit.mjs
 *   ONLY=login,admin-login WIDTHS=390 SHOTS=0 node apps/web/scripts/v19-page-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3219';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v19');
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
const SHOT_SUFFIX = process.env['SHOT_SUFFIX'] ?? '';
const CHANNEL = process.env['BROWSER_CHANNEL'];

/* ── fixtures (test data only) ────────────────────────────────────────────── */

const CUSTOMER = {
  id: 1,
  email: 'client@example.invalid',
  first_name: 'Test',
  last_name: 'Client',
  phone: null,
  email_verified_at: '2026-11-01T00:00:00.000Z',
};

const UNVERIFIED_CUSTOMER = { ...CUSTOMER, email_verified_at: null };

const ORDERS = [
  {
    order_number: 'MH-TEST-0001',
    status: 'PAID',
    currency: 'USD',
    grand_total: '3200.00',
    placed_at: '2026-12-01T09:00:00.000Z',
    item_count: 1,
  },
  {
    order_number: 'MH-TEST-0002',
    status: 'PENDING_PAYMENT',
    currency: 'USD',
    grand_total: '1450.00',
    placed_at: '2026-11-20T09:00:00.000Z',
    item_count: 1,
  },
];

const SAVED = {
  gemstones: [
    {
      ref: 'TEST-GEM-1',
      slug: 'test-loose-stone-a',
      name: 'Test loose stone, 1.00 ct',
      variety: 'Test variety',
    },
  ],
  settings: [
    {
      ref: 'TEST-SET-1',
      name: 'Test setting, white gold',
      jewellery_type: 'Ring',
    },
  ],
};

const ADDRESSES = [
  {
    id: 1,
    label: 'Home',
    recipient: 'Test recipient',
    line1: '1 Test Street',
    line2: null,
    city: 'Test City',
    region: null,
    postal_code: '00000',
    country: 'AE',
    phone: null,
    is_default: true,
  },
];

const EMPTY_SAVED = { gemstones: [], settings: [] };

/* ── states ───────────────────────────────────────────────────────────────── */

const STATES = [
  { name: 'account', path: '/account', auth: 'customer' },
  { name: 'account-empty', path: '/account', auth: 'customer', empty: true },
  { name: 'account-unverified', path: '/account', auth: 'unverified' },
  { name: 'account-orders', path: '/account/orders', auth: 'customer' },
  { name: 'account-orders-empty', path: '/account/orders', auth: 'customer', empty: true },
  { name: 'account-wishlist', path: '/account/saved', auth: 'customer' },
  { name: 'account-wishlist-empty', path: '/account/saved', auth: 'customer', empty: true },
  { name: 'account-addresses', path: '/account/addresses', auth: 'customer' },
  { name: 'account-addresses-empty', path: '/account/addresses', auth: 'customer', empty: true },
  { name: 'account-profile', path: '/account/settings', auth: 'customer' },
  { name: 'account-signed-out', path: '/account', auth: 'signed-out' },
  { name: 'login', path: '/account/login' },
  { name: 'login-error', path: '/account/login', advance: 'login-error' },
  { name: 'register', path: '/account/register' },
  { name: 'admin-login', path: '/admin/login' },
  { name: 'vendor-login', path: '/vendor/login' },
].filter((state) => ONLY.length === 0 || ONLY.includes(state.name));

mkdirSync(OUT_DIR, { recursive: true });

const installFixtures = async (page, state) => {
  if (state.advance === 'login-error') {
    /* The real endpoint's failure envelope, so the form shows the server's
       message through the shared Notice rather than a fixture-only shape. */
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Test: the email or password was not accepted.',
          },
        }),
      }),
    );
  }

  if (state.auth === undefined) return;

  await page.route('**/api/fresh/auth/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const respond = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.pathname === '/api/fresh/auth/me') {
      if (state.auth === 'signed-out') return respond(401, { error: 'Unauthorised' });
      return respond(200, {
        customer: state.auth === 'unverified' ? UNVERIFIED_CUSTOMER : CUSTOMER,
      });
    }
    if (url.pathname === '/api/fresh/auth/orders') {
      return respond(200, state.empty === true ? [] : ORDERS);
    }
    if (url.pathname === '/api/fresh/auth/favourites') {
      return respond(200, state.empty === true ? EMPTY_SAVED : SAVED);
    }
    if (url.pathname === '/api/fresh/auth/addresses') {
      return respond(200, state.empty === true ? [] : ADDRESSES);
    }
    return respond(200, {});
  });
};

/* ── measurement ──────────────────────────────────────────────────────────── */

const MEASURE = () => {
  const round = (value) => Math.round(value * 10) / 10;
  const root = document.documentElement;
  const text = (element) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const rect = (element) => {
    if (element === null) return null;
    const box = element.getBoundingClientRect();
    return { top: Math.round(box.top), left: Math.round(box.left), width: Math.round(box.width), height: Math.round(box.height) };
  };

  const clipped = [
    ...document.querySelectorAll(
      '.mp-page, .mp-plate, .mp-masthead, .mp-section, .mp-account, .mp-account__body, .mp-account-nav, .mp-line, .mp-line__row, .mp-panel, .mp-state, .mp-taxon, .mp-taxon-list, .mp-actions, .mp-form-grid, .mp-deflist, .mp-address, .mh-auth, .mh-auth__card, .mh-auth__panel, .mh-auth__aside, .mh-auth__form',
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

  const smallTargets = [...document.querySelectorAll('.mp-page a[href], .mp-page button, .mh-auth a[href], .mh-auth button')]
    .filter((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        style.display !== 'inline' &&
        box.width > 0 &&
        box.height > 0 &&
        (round(box.width) < 44 || round(box.height) < 44)
      );
    })
    .slice(0, 16)
    .map((element) => ({
      tag: element.tagName.toLowerCase(),
      text: text(element).slice(0, 40),
      w: round(element.getBoundingClientRect().width),
      h: round(element.getBoundingClientRect().height),
    }));

  const auth = document.querySelector('.mh-auth');
  const authSplit = (() => {
    if (auth === null) return null;
    const aside = auth.querySelector('.mh-auth__aside');
    const panel = auth.querySelector('.mh-auth__panel');
    const asideBox = rect(aside);
    const panelBox = rect(panel);
    return {
      columns: getComputedStyle(auth).gridTemplateColumns,
      aside: asideBox,
      panel: panelBox,
      /** Above 900 px the two halves are equal within 2 px. */
      halvesEqual:
        asideBox !== null &&
        panelBox !== null &&
        Math.abs(asideBox.width - panelBox.width) <= 2,
      /** At and below 900 px the plate sits above the form. */
      stacked:
        asideBox !== null && panelBox !== null && asideBox.top < panelBox.top,
      /** The plate and the form must meet: no dead band between the halves. */
      stackGap:
        asideBox !== null && panelBox !== null
          ? Math.max(0, panelBox.top - (asideBox.top + asideBox.height))
          : null,
    };
  })();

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
      accountNav: document.querySelectorAll('.mp-account-nav').length,
      accountNavCurrent: document.querySelectorAll('.mp-account-nav [aria-current="page"]').length,
      line: document.querySelectorAll('.mp-line').length,
      linkedLine: document.querySelectorAll('.mp-line--linked a.mp-line__row').length,
      panel: document.querySelectorAll('.mp-panel').length,
      state: document.querySelectorAll('.mp-state').length,
      taxon: document.querySelectorAll('.mp-taxon').length,
      auth: document.querySelectorAll('.mh-auth').length,
      authMain: document.querySelectorAll('main.mh-auth').length,
      form: document.querySelectorAll('.mh-auth__form').length,
    },
    h1: [...document.querySelectorAll('h1')].map((element) => text(element).slice(0, 90)),
    h1Count: document.querySelectorAll('h1').length,
    mains: document.querySelectorAll('main').length,
    authSplit,
    orderRow: (() => {
      const row = document.querySelector('.mp-line--linked a.mp-line__row');
      return row === null ? null : rect(row);
    })(),
    /* The segmented rail scrolls on a phone; the current section must be
       fully inside it, not half under the edge. */
    navActiveClipped: (() => {
      const list = document.querySelector('.mp-account-nav ul');
      const active = list?.querySelector('[aria-current="page"]');
      if (!list || !active) return null;
      const listBox = list.getBoundingClientRect();
      const activeBox = active.getBoundingClientRect();
      const horizontalScroll = list.scrollWidth > list.clientWidth + 1;
      if (!horizontalScroll) return false;
      return activeBox.left < listBox.left - 1 || activeBox.right > listBox.right + 1;
    })(),
    brokenImages: [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.getAttribute('src')),
  };
};

const stabilise = async (page, width) => {
  const viewportHeight = width < 700 ? 844 : 900;
  await page.evaluate(
    async ({ vh }) => {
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

      /* `100svh` follows the viewport, so a full-page frame would stretch the
         auth frame to the whole document and centre the card in it. Pin the
         frame to the live viewport height first, exactly as v16 pinned the
         homepage hero. */
      const auth = document.querySelector('.mh-auth');
      if (auth !== null) auth.style.minHeight = `${vh}px`;

      /* The demo notice is a required, fixed element. A full-page capture
         stretches the frame, so pin it to the last 110 px instead of leaving
         it floating across the middle of the document. */
      const badge = document.querySelector('.demo-content-badge');
      if (badge !== null && getComputedStyle(badge).position === 'fixed') {
        badge.style.position = 'absolute';
        badge.style.top = `${document.documentElement.scrollHeight - 110}px`;
        badge.style.bottom = 'auto';
      }
    },
    { vh: viewportHeight },
  );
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

    if (state.advance === 'login-error') {
      await page.getByLabel('Email').fill('client@example.invalid');
      await page.getByLabel('Password').fill('not-a-real-password');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.waitForSelector('.mi-notice', { timeout: 30_000 });
      /* The submit scrolled the button into view, which leaves the fixed
         navbar over the light paper. Measure axe and the split at the page's
         rest position, the way the door opens, then capture the full page. */
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    }

    await page.addScriptTag({ content: AXE });
    const axe = await axeRun(page);
    const measurement = await page.evaluate(MEASURE);
    const axeNodes = axe.violations.reduce((total, violation) => total + violation.nodes, 0);

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      await stabilise(page, width);
      const captureHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.min(captureHeight, 16000) });
      await page.waitForTimeout(400);
      const suffix = SHOT_SUFFIX.length > 0 ? `-${SHOT_SUFFIX}` : '';
      await page.screenshot({
        path: path.join(OUT_DIR, `${state.name}${suffix}-${width}.png`),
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

const flat = results;

const summary = {
  base: BASE,
  widths: WIDTHS,
  states: STATES.length,
  pageLoads: results.length,
  statuses: [...new Set(results.map((entry) => entry.status))],
  axeNodes: flat.reduce((total, entry) => total + entry.axeNodes, 0),
  axeViolations: flat.flatMap((entry) =>
    entry.axeViolations.map((violation) => ({
      state: entry.state,
      width: entry.width,
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes,
      targets: violation.targets,
    })),
  ),
  axeIncomplete: flat.reduce((total, entry) => total + entry.axeIncomplete, 0),
  overflowMax: Math.max(0, ...flat.map((entry) => entry.overflow)),
  clippedContainers: flat.reduce((total, entry) => total + entry.clipped.length, 0),
  clippedDetail: flat.flatMap((entry) =>
    entry.clipped.map((clipped) => ({ state: entry.state, width: entry.width, ...clipped })),
  ),
  consoleErrorCount: consoleErrors.reduce((total, entry) => total + entry.errors.length, 0),
  brokenImages: flat.reduce((total, entry) => total + entry.brokenImages.length, 0),
  h1Counts: [...new Set(flat.map((entry) => entry.h1Count))],
  duplicateH1: flat
    .filter((entry) => entry.h1Count !== 1)
    .map(({ state, width, h1 }) => ({ state, width, h1 })),
  mainCounts: [...new Set(flat.map((entry) => entry.mains))],
  smallTargets: flat.flatMap((entry) =>
    entry.smallTargets.map((target) => ({ state: entry.state, width: entry.width, ...target })),
  ),
  smallTargetsBelow24: flat.reduce(
    (total, entry) => total + entry.smallTargets.filter((target) => target.w < 24 || target.h < 24).length,
    0,
  ),
  shells: Object.fromEntries(
    STATES.map((state) => {
      const first = results.find((entry) => entry.state === state.name);
      return [state.name, first?.shells ?? null];
    }),
  ),
  /* The split is the brief's own geometry: equal halves above 900 px, the
     plate above the form at and below it. */
  authSplit: Object.fromEntries(
    STATES.map((state) => [state.name, results.find((entry) => entry.state === state.name)?.authSplit ?? null]).filter(
      ([, value]) => value !== null,
    ),
  ),
  authSplitFailures: results
    .filter((entry) => entry.authSplit !== null)
    .filter(
      (entry) =>
        (entry.width > 900 && entry.authSplit.halvesEqual !== true) ||
        (entry.width <= 900 && entry.authSplit.stacked !== true) ||
        (entry.width <= 900 && (entry.authSplit.stackGap ?? 0) > 1),
    )
    .map(({ state, width, authSplit }) => ({ state, width, authSplit })),
  authStackGapMax: Math.max(
    0,
    ...results
      .filter((entry) => entry.authSplit !== null && entry.width <= 900)
      .map((entry) => entry.authSplit.stackGap ?? 0),
  ),
  orderRowHeights: [
    ...new Set(
      results
        .filter((entry) => entry.orderRow !== null)
        .map((entry) => entry.orderRow.height),
    ),
  ],
  accountNavCurrent: flat
    .filter((entry) => entry.shells.accountNav > 0)
    .map(({ state, width, shells }) => ({ state, width, current: shells.accountNavCurrent })),
  accountNavCurrentFailures: flat
    .filter((entry) => entry.shells.accountNav > 0 && entry.shells.accountNavCurrent !== 1)
    .map(({ state, width, shells }) => ({ state, width, current: shells.accountNavCurrent })),
  navActiveClipped: flat
    .filter((entry) => entry.navActiveClipped === true)
    .map(({ state, width }) => ({ state, width })),
};

writeFileSync(
  path.join(OUT_DIR, `audit${SHOT_SUFFIX.length > 0 ? `-${SHOT_SUFFIX}` : ''}.json`),
  JSON.stringify({ summary, consoleErrors, results }, null, 2),
);

console.log(JSON.stringify(summary, null, 2));
