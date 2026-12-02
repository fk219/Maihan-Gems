#!/usr/bin/env node
/**
 * apps/web/scripts/v19-link-check.mjs
 *
 * Resolves every internal link the five Phase 4 routes render: the destination
 * must answer < 400 with redirects disabled, and an in-page hash must name an
 * element on the page that carries it.
 *
 * The account island reads `/api/fresh/auth/**` in the browser, so this script
 * answers those calls with the same synthetic fixtures the page audit uses.
 * An order row links to the receipt, which is a Server Component reading the
 * order server-side: the script also runs the fixture order server on
 * FIXTURE_PORT, and the app must be started with FRESH_API_URL pointing at it
 * (the v18 harness does the same).
 *
 * Catalogue destinations (`/products/<slug>`, `/settings/<sku>`) are reported
 * separately: a database-less build answers them 404 by design (`notFound()`),
 * which is a property of the environment, not of the link.
 *
 * Usage: BASE_URL=http://localhost:3219 FRESH_API_URL=http://127.0.0.1:3210 \
 *        node apps/web/scripts/v19-link-check.mjs
 */
import { createServer } from 'node:http';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3219';
const FIXTURE_PORT = Number(process.env['FIXTURE_PORT'] ?? 3210);
const CHANNEL = process.env['BROWSER_CHANNEL'];

const ORDER_NUMBER = 'MH-TEST-0001';

const ORDER = {
  order_number: ORDER_NUMBER,
  email: 'client@example.invalid',
  status: 'PAID',
  currency: 'USD',
  subtotal: '3200.00',
  discount: '0.00',
  shipping: '0.00',
  tax: '0.00',
  grand_total: '3200.00',
  shipping_address: {
    recipient: 'Test recipient',
    line1: '1 Test Street',
    line2: null,
    city: 'Test City',
    postal_code: '00000',
    country: 'AE',
  },
  customer_note: null,
  placed_at: '2026-12-01T09:00:00.000Z',
  paid_at: '2026-12-01T09:05:00.000Z',
  items: [
    {
      description: 'Test line: loose stone',
      code_snapshot: 'TEST-GEM-1',
      quantity: 1,
      unit_price: '3200.00',
      line_total: '3200.00',
    },
  ],
  events: [{ event: 'ORDER_PLACED', created_at: '2026-12-01T09:00:00.000Z' }],
};

const fixture = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${FIXTURE_PORT}`);
  if (url.pathname === `/api/v1/orders/${ORDER_NUMBER}`) {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(ORDER));
    return;
  }
  response.writeHead(404, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ error: { code: 'NOT_FOUND' } }));
});

await new Promise((resolve) => fixture.listen(FIXTURE_PORT, '127.0.0.1', resolve));

const CUSTOMER = {
  id: 1,
  email: 'client@example.invalid',
  first_name: 'Test',
  last_name: 'Client',
  phone: null,
  email_verified_at: '2026-11-01T00:00:00.000Z',
};

const ORDERS = [
  {
    order_number: ORDER_NUMBER,
    status: 'PAID',
    currency: 'USD',
    grand_total: '3200.00',
    placed_at: '2026-12-01T09:00:00.000Z',
    item_count: 1,
  },
];

const SAVED = {
  gemstones: [
    { ref: 'TEST-GEM-1', slug: 'test-loose-stone-a', name: 'Test loose stone, 1.00 ct', variety: 'Test variety' },
  ],
  settings: [{ ref: 'TEST-SET-1', name: 'Test setting, white gold', jewellery_type: 'Ring' }],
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

const STATES = [
  { name: 'account', path: '/account', auth: 'customer' },
  { name: 'account-empty', path: '/account', auth: 'customer', empty: true },
  { name: 'account-orders', path: '/account/orders', auth: 'customer' },
  { name: 'account-wishlist', path: '/account/saved', auth: 'customer' },
  { name: 'account-addresses', path: '/account/addresses', auth: 'customer' },
  { name: 'account-addresses-empty', path: '/account/addresses', auth: 'customer', empty: true },
  { name: 'account-profile', path: '/account/settings', auth: 'customer' },
  { name: 'account-signed-out', path: '/account', auth: 'signed-out' },
  { name: 'login', path: '/account/login' },
  { name: 'register', path: '/account/register' },
  { name: 'admin-login', path: '/admin/login' },
  { name: 'vendor-login', path: '/vendor/login' },
];

const installFixtures = async (page, state) => {
  if (state.auth === undefined) return;
  await page.route('**/api/fresh/auth/**', (route) => {
    const url = new URL(route.request().url());
    const respond = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.pathname === '/api/fresh/auth/me') {
      return state.auth === 'signed-out'
        ? respond(401, { error: 'Unauthorised' })
        : respond(200, { customer: CUSTOMER });
    }
    if (url.pathname === '/api/fresh/auth/orders') return respond(200, state.empty === true ? [] : ORDERS);
    if (url.pathname === '/api/fresh/auth/favourites') {
      return respond(200, state.empty === true ? { gemstones: [], settings: [] } : SAVED);
    }
    if (url.pathname === '/api/fresh/auth/addresses') {
      return respond(200, state.empty === true ? [] : ADDRESSES);
    }
    return respond(200, {});
  });
};

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

const links = new Map();
const hashes = new Map();
const hashOnly = new Map();

for (const state of STATES) {
  const stateContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await stateContext.newPage();
  await installFixtures(page, state);
  await page.goto(`${BASE}${state.path}`, { waitUntil: 'networkidle', timeout: 90_000 });

  const found = await page.evaluate(() => ({
    hrefs: [...document.querySelectorAll('a[href]')].map((anchor) => anchor.getAttribute('href') ?? ''),
    ids: [...document.querySelectorAll('[id]')].map((element) => element.id),
  }));

  for (const href of found.hrefs) {
    if (href.startsWith('#')) {
      if (!hashOnly.has(href)) hashOnly.set(href, []);
      hashOnly.get(href).push({ state: state.name, ok: found.ids.includes(href.slice(1)) });
      continue;
    }
    if (!href.startsWith('/')) continue;
    if (!links.has(href)) links.set(href, []);
    links.get(href).push(state.name);
    const hash = href.includes('#') ? href.split('#')[1] : null;
    if (hash !== null) hashes.set(href, found.ids.includes(hash));
  }

  await stateContext.close();
}

const CATALOGUE = (path) =>
  path.startsWith('/products/') || (path.startsWith('/settings/') && path !== '/settings');

const results = [];
for (const href of [...links.keys()].sort()) {
  const path = href.split('#')[0];
  const response = await context.request.get(`${BASE}${path === '' ? '/' : path}`, {
    maxRedirects: 0,
    failOnStatusCode: false,
  });
  const hash = href.includes('#') ? href.split('#')[1] : null;
  results.push({
    href,
    status: response.status(),
    hashOk: hash === null ? true : hashes.get(href) === true,
    catalogueDependent: CATALOGUE(path === '' ? '/' : path),
    from: [...new Set(links.get(href))],
  });
}

for (const [href, uses] of [...hashOnly.entries()].sort()) {
  results.push({
    href,
    status: 200,
    hashOk: uses.every((use) => use.ok),
    catalogueDependent: false,
    from: [...new Set(uses.map((use) => use.state))],
  });
}

await browser.close();
await new Promise((resolve) => fixture.close(resolve));

const failing = results.filter((row) => (row.status >= 400 && !row.catalogueDependent) || row.hashOk === false);
const catalogue = results.filter((row) => row.catalogueDependent);

for (const row of results) {
  const ok = (row.status < 400 || row.catalogueDependent) && row.hashOk;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${String(row.status).padEnd(4)} ${
      row.hashOk ? 'hash-ok' : 'HASH-MISSING'
    }  ${row.href}  (${row.from.join(', ')})${row.catalogueDependent ? '  [catalogue-dependent]' : ''}`,
  );
}
console.log(
  `\n${results.length} destinations checked, ${failing.length} failing, ${catalogue.length} tagged catalogue-dependent`,
);
process.exit(failing.length === 0 ? 0 : 1);
