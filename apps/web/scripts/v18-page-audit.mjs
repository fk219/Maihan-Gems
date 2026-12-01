#!/usr/bin/env node
/**
 * apps/web/scripts/v18-page-audit.mjs
 *
 * The Phase 3 gate for the commerce funnel. Every number comes from the built
 * site; nothing is inferred from the source.
 *
 * The five routes are measured at four widths in every state the funnel can
 * render without a database: the empty tray, a populated tray, the checkout
 * with nothing to check out, the checkout with a selection, the two later
 * stages driven through the real handlers, the order receipt, and the receipt's
 * error boundary.
 *
 * The environment has no catalogue database and no payment provider, so:
 *
 *   - the browser's calls to the commerce endpoints are answered by this
 *     script's fixtures (seeded through `page.route`, never written to the
 *     repo's data layer);
 *   - the receipt is a Server Component that reads the order server-side, so
 *     the script also runs a fixture server on FIXTURE_PORT and the app must be
 *     started with FRESH_API_URL pointing at it.
 *
 * Every fixture is obviously synthetic ("Test loose stone", buyer@example.invalid,
 * MH-TEST-0001). No catalogue value, price or order from the source evidence is
 * reproduced here, and the screenshots say so in the folder README.
 *
 * Usage (production server, DATABASE_URL empty):
 *   FRESH_API_URL=http://127.0.0.1:3210 next start -p 3218
 *   BASE_URL=http://localhost:3218 node apps/web/scripts/v18-page-audit.mjs
 *   WIDTHS=320,390,768,1440 SHOTS=0 node apps/web/scripts/v18-page-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3218';
const FIXTURE_PORT = Number(process.env['FIXTURE_PORT'] ?? 3210);
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v18');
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
const CHANNEL = process.env['BROWSER_CHANNEL'];

/* ── fixtures ───────────────────────────────────────────────────────────────
 * Shapes copied from the endpoints' own contracts. Values are test data. */

const ORDER_NUMBER = 'MH-TEST-0001';
const ERROR_ORDER = 'MH-ERROR-1';
const CART_TOKEN = 'audit-cart-token';
const CHECKOUT_TOKEN = 'audit-checkout-token';

const ORDER = {
  order_number: ORDER_NUMBER,
  email: 'buyer@example.invalid',
  status: 'PENDING_PAYMENT',
  currency: 'USD',
  subtotal: '4650.00',
  discount: '0.00',
  shipping: '0.00',
  tax: '0.00',
  grand_total: '4650.00',
  shipping_address: {
    recipient: 'Test recipient',
    line1: '1 Test Street',
    line2: null,
    city: 'Test City',
    postal_code: '00000',
    country: 'AE',
  },
  customer_note: null,
  placed_at: '2026-12-02T09:00:00.000Z',
  paid_at: null,
  items: [
    {
      description: 'Test line: loose stone',
      code_snapshot: 'TEST-0001',
      quantity: 1,
      unit_price: '3200.00',
      line_total: '3200.00',
    },
    {
      description: 'Test line: setting',
      code_snapshot: 'TEST-0002',
      quantity: 1,
      unit_price: '1450.00',
      line_total: '1450.00',
    },
  ],
  events: [{ event: 'ORDER_PLACED', created_at: '2026-12-02T09:00:00.000Z' }],
};

const SERVER_CART = {
  data: {
    state: 'ACTIVE',
    cart_token: CART_TOKEN,
    items: [
      {
        id: 'line-1',
        product_id: '11111111-1111-4111-8111-111111111111',
        product_slug: 'test-loose-stone-a',
        title: 'Test loose stone, 1.00 ct',
        configuration_id: null,
        quantity: 1,
        unit_price: '3200.00',
        line_total: '3200.00',
      },
      {
        id: 'line-2',
        product_id: '22222222-2222-4222-8222-222222222222',
        product_slug: 'test-setting-b',
        title: 'Test setting, white gold',
        configuration_id: null,
        quantity: 1,
        unit_price: '1450.00',
        line_total: '1450.00',
      },
    ],
  },
};

const PROVIDER_BAG = [
  {
    id: 'bag-1',
    sku: 'TEST-0001',
    slug: 'test-loose-stone-a',
    name: 'Test loose stone, 1.00 ct',
    subtitle: '',
    price: 3200,
    image: '',
    kind: 'gemstone',
    quantity: 1,
  },
];

const CHECKOUT_CART = {
  token: CHECKOUT_TOKEN,
  currency: 'USD',
  subtotal: 4650,
  items: [
    {
      id: 1,
      product_ref: 'TEST-0001',
      product_name: 'Test loose stone, 1.00 ct',
      product_kind: 'gemstone',
      quantity: 1,
      unit_price: 3200,
      line_total: 3200,
      currency: 'USD',
    },
    {
      id: 2,
      product_ref: 'TEST-0002',
      product_name: 'Test setting, white gold',
      product_kind: 'setting',
      quantity: 1,
      unit_price: 1450,
      line_total: 1450,
      currency: 'USD',
    },
  ],
};

const PLACED_ORDER = {
  order_number: ORDER_NUMBER,
  access_token: 'audit-access-token',
  totals: {
    subtotal: 4650,
    discount: 0,
    tax: 0,
    tax_label: 'VAT 0%',
    shipping: 0,
    grand_total: 4650,
    currency: 'USD',
  },
};

/* ── the fixture server the receipt's server read talks to ────────────────── */

const fixture = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${FIXTURE_PORT}`);
  const json = (status, body) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };

  if (request.method === 'GET' && url.pathname === `/api/v1/orders/${ORDER_NUMBER}`) {
    return json(200, ORDER);
  }
  if (request.method === 'GET' && url.pathname === `/api/v1/orders/${ERROR_ORDER}`) {
    return json(500, { error: { code: 'FIXTURE_FAILURE' } });
  }
  return json(404, { error: { code: 'NOT_FOUND' } });
});

await new Promise((resolve) => fixture.listen(FIXTURE_PORT, '127.0.0.1', resolve));

/* ── the states ─────────────────────────────────────────────────────────────
 * `bag`: seed this device's tray. `fresh`: answer the checkout flow's calls.
 * `advance`: drive the real handlers before measuring. */

const STATES = [
  { name: 'cart-empty', path: '/cart' },
  { name: 'cart', path: '/cart', bag: 'server', serverCart: true },
  { name: 'checkout-empty', path: '/checkout/order-summary' },
  { name: 'checkout-payment-order', path: '/checkout/payment-order' },
  { name: 'checkout-secure-payment', path: '/checkout/secure-payment' },
  { name: 'checkout-selection', path: '/checkout/order-summary', bag: 'checkout', fresh: true },
  { name: 'checkout-step-2', path: '/checkout/order-summary', bag: 'checkout', fresh: true, advance: 'place' },
  { name: 'checkout-step-3', path: '/checkout/order-summary', bag: 'checkout', fresh: true, advance: 'pay' },
  { name: 'confirmation', path: `/checkout/confirmation/${ORDER_NUMBER}` },
  { name: 'confirmation-error', path: `/checkout/confirmation/${ERROR_ORDER}` },
];

mkdirSync(OUT_DIR, { recursive: true });

/* ── per-page fixtures ────────────────────────────────────────────────────── */

const installFixtures = async (page, state) => {
  if (state.bag === 'server') {
    await page.route('**/api/v1/carts/**', (route) => {
      if (route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(SERVER_CART),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{}}' });
    });
  }

  if (state.fresh !== true) {
    /* The flow probes the saved-address endpoint on mount. A guest gets 401
       from the real endpoint (a pre-existing condition, recorded in the
       README); the fixture answers the empty list so the audit measures the
       page rather than the API's auth policy. */
    if (state.path.startsWith('/checkout/')) {
      await page.route('**/api/fresh/auth/addresses', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
      );
    }
    return;
  }

  await page.route('**/api/fresh/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const respond = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.pathname === '/api/fresh/auth/addresses') return respond(200, []);
    if (url.pathname === '/api/fresh/carts' && request.method() === 'POST') {
      return respond(200, { token: CHECKOUT_TOKEN });
    }
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/items`) return respond(200, {});
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/quote`) {
      /* The quote is not configured in this environment. The page must state
         that, not invent tax, shipping or a total due. */
      return respond(404, { error: { code: 'QUOTE_UNAVAILABLE' } });
    }
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}`) return respond(200, CHECKOUT_CART);
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/checkout`) return respond(200, PLACED_ORDER);
    if (url.pathname === `/api/fresh/orders/${ORDER_NUMBER}/pay`) return respond(200, {});
    if (url.pathname === `/api/fresh/orders/${ORDER_NUMBER}`) {
      return respond(200, {
        items: ORDER.items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          line_total: item.line_total,
        })),
      });
    }
    return respond(404, { error: { code: 'FIXTURE_MISS' } });
  });

  /* Registered last, so it wins over the generic handler above. */
  if (state.path.startsWith('/checkout/')) {
    await page.route('**/api/fresh/auth/addresses', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );
  }
};

const fillAndSubmit = async (page) => {
  await page.getByLabel('Recipient').fill('Test recipient');
  await page.getByLabel('Address line 1').fill('1 Test Street');
  await page.getByLabel('City').fill('Test City');
  await page.getByLabel('Email').fill('buyer@example.invalid');
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('button')].some(
        (button) => button.textContent?.trim() === 'Place order' && button.disabled === false,
      ),
    undefined,
    { timeout: 30_000 },
  );
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.getByRole('heading', { name: 'Amount due', exact: true }).waitFor({ timeout: 30_000 });
};

const advance = async (page, state) => {
  if (state.advance === 'place' || state.advance === 'pay') await fillAndSubmit(page);
  if (state.advance === 'pay') {
    await page.getByRole('button', { name: /^Pay / }).click();
    await page
      .getByRole('heading', { name: 'Order confirmed', exact: true })
      .waitFor({ timeout: 30_000 });
  }
};

/* ── measurement ──────────────────────────────────────────────────────────── */

const MEASURE = () => {
  const round = (value) => Math.round(value * 10) / 10;
  const root = document.documentElement;
  const text = (element) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  /* The currency word is visually hidden inside the cell (so assistive tech
     still hears it). Strip hidden nodes before checking what is printed. */
  const visibleText = (element) => {
    const clone = element.cloneNode(true);
    clone.querySelectorAll('.visually-hidden').forEach((node) => node.remove());
    return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
  };

  const clipped = [
    ...document.querySelectorAll(
      '.mp-page, .mp-plate, .mp-masthead, .mp-section, .mp-card, .mp-state, .mp-line, .mp-summary, .mp-progress, .mp-columns, .mp-funnel, .mp-form-grid, .mp-receipt, .mp-step',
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

  /* Scoped to the page plate: the storefront navbar and footer are not this
     phase's surface and are measured by their own evidence. */
  const smallTargets = [...document.querySelectorAll('.mp-page a[href], .mp-page button')]
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        /* WCAG 2.5.8 exempts a link that sits inline in a sentence: its size is
           set by the line-height of the text around it. */
        style.display !== 'inline' &&
        rect.width > 0 &&
        rect.height > 0 &&
        (round(rect.width) < 44 || round(rect.height) < 44)
      );
    })
    .slice(0, 12)
    .map((element) => ({
      tag: element.tagName.toLowerCase(),
      text: text(element).slice(0, 40),
      w: round(element.getBoundingClientRect().width),
      h: round(element.getBoundingClientRect().height),
    }));

  const moneyCells = [
    ...document.querySelectorAll('.mp-line__amount, .mp-summary__row dd'),
  ].map(visibleText);
  const currencyInCell = moneyCells.filter((value) => /(USD|AED|BHAT|\$)/.test(value));

  return {
    documentWidth: root.scrollWidth,
    viewportWidth: window.innerWidth,
    overflow: Math.max(0, root.scrollWidth - window.innerWidth),
    clipped,
    smallTargets,
    moneyCells,
    currencyInCell,
    currencyLabels: [
      ...document.querySelectorAll('.mp-line-head, .mp-summary__meta, .mp-line-currency'),
    ].map(text),
    shells: {
      page: document.querySelectorAll('.mp-page').length,
      shell: document.querySelectorAll('.mp-shell').length,
      plate: document.querySelectorAll('.mp-plate').length,
      masthead: document.querySelectorAll('.mp-masthead').length,
      sectionHeader: document.querySelectorAll('.mp-section').length,
      line: document.querySelectorAll('.mp-line').length,
      summary: document.querySelectorAll('.mp-summary').length,
      progress: document.querySelectorAll('.mp-progress').length,
      state: document.querySelectorAll('.mp-state').length,
      receipt: document.querySelectorAll('.mp-receipt').length,
      steps: document.querySelectorAll('.mp-step').length,
    },
    stepper: [...document.querySelectorAll('.mp-progress__item')].map((item) => ({
      state: item.getAttribute('data-state'),
      current: item.getAttribute('aria-current'),
      label: text(item.querySelector('.mp-progress__label')),
    })),
    /* Measured within the page plate: the storefront navbar's own height
       follows the cart count (a pre-existing, untouched surface), so a
       document-offset would compare the navbar, not the stepper. */
    stepperBox: (() => {
      const progress = document.querySelector('.mp-progress');
      const page = document.querySelector('.mp-page');
      if (progress === null || page === null) return null;
      const rect = progress.getBoundingClientRect();
      const pageRect = page.getBoundingClientRect();
      return {
        top: Math.round(rect.top - pageRect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    })(),
    h1: [...document.querySelectorAll('h1')].map((element) => text(element).slice(0, 90)),
    brokenImages: [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.getAttribute('src')),
    unconfigured: [...document.querySelectorAll('.mp-summary__row dd')]
      .map(text)
      .filter((value) => /placement|placement/i.test(value)),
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

      /* The demo notice is a required, fixed element. A full-page capture
         stretches the frame, so pin it to the last screen instead of leaving
         it floating across the middle of the document. */
      const badge = document.querySelector('.demo-content-badge');
      if (badge !== null && getComputedStyle(badge).position === 'fixed') {
        badge.style.position = 'absolute';
        badge.style.top = `${document.documentElement.scrollHeight - vh * 0.7}px`;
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

    if (state.bag !== undefined) {
      await context.addInitScript(
        ({ bag, token }) => {
          window.localStorage.setItem('maihan_cart_v1', JSON.stringify(bag));
          if (token !== null) window.localStorage.setItem('maihan_cart_token', token);
        },
        { bag: PROVIDER_BAG, token: state.bag === 'server' ? CART_TOKEN : null },
      );
    }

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

    if (state.advance !== undefined) await advance(page, state);

    await page.addScriptTag({ content: AXE });
    const axe = await axeRun(page);
    const measurement = await page.evaluate(MEASURE);
    const axeNodes = axe.violations.reduce((total, violation) => total + violation.nodes, 0);

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      await stabilise(page, width);
      const captureHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.min(captureHeight, 16000) });
      await page.waitForTimeout(400);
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
await new Promise((resolve) => fixture.close(resolve));

const byState = (name) => results.filter((entry) => entry.state === name);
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
  h1Counts: [...new Set(flat.map((entry) => entry.h1.length))],
  duplicateH1: flat.filter((entry) => entry.h1.length > 1).map(({ state, width, h1 }) => ({ state, width, h1 })),
  currencyPrintedInCell: flat.reduce((total, entry) => total + entry.currencyInCell.length, 0),
  currencyCellDetail: flat
    .filter((entry) => entry.currencyInCell.length > 0)
    .map(({ state, width, currencyInCell }) => ({ state, width, currencyInCell })),
  shells: Object.fromEntries(
    STATES.map((state) => {
      const first = byState(state.name)[0];
      return [state.name, first?.shells ?? null];
    }),
  ),
  stepper: Object.fromEntries(
    STATES.filter((state) => state.name.startsWith('checkout')).map((state) => [
      state.name,
      byState(state.name)[0]?.stepper ?? null,
    ]),
  ),
  /* "Same position" is measured, not asserted: the stepper's document box must
     be identical on the first, second and third stage. */
  stepperBoxes: Object.fromEntries(
    STATES.filter((state) =>
      ['checkout-selection', 'checkout-step-2', 'checkout-step-3'].includes(state.name),
    ).map((state) => [state.name, byState(state.name)[0]?.stepperBox ?? null]),
  ),
  unconfiguredStates: Object.fromEntries(
    STATES.map((state) => [state.name, byState(state.name)[0]?.unconfigured ?? []]),
  ),
  smallTargets: flat.flatMap((entry) =>
    entry.smallTargets.map((target) => ({ state: entry.state, width: entry.width, ...target })),
  ),
  smallTargetsBelow24: flat.reduce(
    (total, entry) =>
      total + entry.smallTargets.filter((target) => target.w < 24 || target.h < 24).length,
    0,
  ),
  receiptRendered: (byState('confirmation')[0]?.shells.receipt ?? 0) > 0,
  confirmationErrorRendered: byState('confirmation-error').every((entry) => entry.shells.state > 0),
};

writeFileSync(
  path.join(OUT_DIR, 'audit.json'),
  JSON.stringify({ summary, consoleErrors, results }, null, 2),
);

console.log(JSON.stringify(summary, null, 2));
