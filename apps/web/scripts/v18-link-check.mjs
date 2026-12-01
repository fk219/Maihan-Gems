#!/usr/bin/env node
/**
 * apps/web/scripts/v18-link-check.mjs
 *
 * Resolves every internal link the commerce funnel renders: the destination
 * must answer < 400 with redirects disabled, and an in-page hash must name an
 * element that exists on the page carrying it.
 *
 * The funnel's pages are measured in the states a visitor can reach: the empty
 * tray, a populated tray, the checkout stages driven through the real handlers,
 * the receipt and its error boundary.
 *
 * The receipt is a Server Component that reads the order server-side, so this
 * script also starts the same fixture order server the page audit uses; the app
 * must be running with FRESH_API_URL pointing at FIXTURE_PORT.
 *
 * Usage: BASE_URL=http://localhost:3218 node apps/web/scripts/v18-link-check.mjs
 */
import { createServer } from 'node:http';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3218';
const FIXTURE_PORT = Number(process.env['FIXTURE_PORT'] ?? 3210);
const CHANNEL = process.env['BROWSER_CHANNEL'];

const ORDER_NUMBER = 'MH-TEST-0001';
const ERROR_ORDER = 'MH-ERROR-1';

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
  shipping_address: null,
  customer_note: null,
  placed_at: '2026-12-02T09:00:00.000Z',
  paid_at: null,
  items: [
    { description: 'Test line: loose stone', code_snapshot: 'TEST-0001', quantity: 1, unit_price: '3200.00', line_total: '3200.00' },
  ],
  events: [{ event: 'ORDER_PLACED', created_at: '2026-12-02T09:00:00.000Z' }],
};

const fixture = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${FIXTURE_PORT}`);
  const json = (status, body) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === `/api/v1/orders/${ORDER_NUMBER}`) return json(200, ORDER);
  if (url.pathname === `/api/v1/orders/${ERROR_ORDER}`) return json(500, { error: { code: 'FIXTURE_FAILURE' } });
  return json(404, { error: { code: 'NOT_FOUND' } });
});

await new Promise((resolve) => fixture.listen(FIXTURE_PORT, '127.0.0.1', resolve));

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

const CHECKOUT_TOKEN = 'audit-checkout-token';
const CHECKOUT_CART = {
  token: CHECKOUT_TOKEN,
  currency: 'USD',
  subtotal: 3200,
  items: [
    { id: 1, product_ref: 'TEST-0001', product_name: 'Test loose stone, 1.00 ct', product_kind: 'gemstone', quantity: 1, unit_price: 3200, line_total: 3200, currency: 'USD' },
  ],
};

const STATES = [
  { name: 'cart-empty', path: '/cart' },
  { name: 'cart', path: '/cart', bag: true },
  { name: 'checkout-empty', path: '/checkout/order-summary' },
  { name: 'checkout-payment-order', path: '/checkout/payment-order' },
  { name: 'checkout-secure-payment', path: '/checkout/secure-payment' },
  { name: 'checkout-step-1', path: '/checkout/order-summary', bag: true, fresh: true },
  { name: 'checkout-step-3', path: '/checkout/order-summary', bag: true, fresh: true, advance: true },
  { name: 'confirmation', path: `/checkout/confirmation/${ORDER_NUMBER}` },
  { name: 'confirmation-error', path: `/checkout/confirmation/${ERROR_ORDER}` },
];

const browser = await chromium.launch(CHANNEL === undefined ? {} : { channel: CHANNEL });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

const links = new Map();
const hashes = new Map();

for (const state of STATES) {
  const stateContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (state.bag === true) {
    await stateContext.addInitScript(
      ({ bag, token }) => {
        window.localStorage.setItem('maihan_cart_v1', JSON.stringify(bag));
        window.localStorage.setItem('maihan_cart_token', token);
      },
      { bag: PROVIDER_BAG, token: 'audit-cart-token' },
    );
  }
  const page = await stateContext.newPage();
  await page.route('**/api/v1/carts/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          state: 'ACTIVE',
          cart_token: 'audit-cart-token',
          items: [
            { id: 'line-1', product_id: '11111111-1111-4111-8111-111111111111', product_slug: 'test-loose-stone-a', title: 'Test loose stone, 1.00 ct', configuration_id: null, quantity: 1, unit_price: '3200.00', line_total: '3200.00' },
          ],
        },
      }),
    }),
  );
  await page.route('**/api/fresh/auth/addresses', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route('**/api/fresh/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const respond = (body) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.pathname === '/api/fresh/carts' && request.method() === 'POST') return respond({ token: CHECKOUT_TOKEN });
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/items`) return respond({});
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/quote`) {
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}`) return respond(CHECKOUT_CART);
    if (url.pathname === `/api/fresh/carts/${CHECKOUT_TOKEN}/checkout`) {
      return respond({
        order_number: ORDER_NUMBER,
        access_token: 'audit-access-token',
        totals: { subtotal: 3200, discount: 0, tax: 0, tax_label: 'VAT 0%', shipping: 0, grand_total: 3200, currency: 'USD' },
      });
    }
    if (url.pathname === `/api/fresh/orders/${ORDER_NUMBER}/pay`) return respond({});
    if (url.pathname === `/api/fresh/orders/${ORDER_NUMBER}`) {
      return respond({ items: [{ description: 'Test line: loose stone', quantity: 1, line_total: '3200.00' }] });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.goto(`${BASE}${state.path}`, { waitUntil: 'networkidle', timeout: 90_000 });

  if (state.advance === true) {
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
    await page.getByRole('button', { name: /^Pay / }).click();
    await page.getByRole('heading', { name: 'Order confirmed', exact: true }).waitFor({ timeout: 30_000 });
  }

  const found = await page.evaluate(() => ({
    hrefs: [...document.querySelectorAll('a[href]')].map((anchor) => anchor.getAttribute('href') ?? ''),
    ids: [...document.querySelectorAll('[id]')].map((element) => element.id),
  }));

  for (const href of found.hrefs) {
    if (!href.startsWith('/')) continue;
    if (!links.has(href)) links.set(href, []);
    links.get(href).push(state.name);
    const hash = href.includes('#') ? href.split('#')[1] : null;
    if (hash !== null) hashes.set(href, found.ids.includes(hash));
  }

  await stateContext.close();
}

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
    from: [...new Set(links.get(href))],
  });
}

await browser.close();
await new Promise((resolve) => fixture.close(resolve));

const failing = results.filter((row) => row.status >= 400 || row.hashOk === false);
for (const row of results) {
  console.log(
    `${row.status < 400 && row.hashOk ? 'OK  ' : 'FAIL'} ${String(row.status).padEnd(4)} ${
      row.hashOk ? 'hash-ok' : 'HASH-MISSING'
    }  ${row.href}  (${row.from.join(', ')})`,
  );
}
console.log(`\n${results.length} destinations checked, ${failing.length} failing`);
process.exit(failing.length === 0 ? 0 : 1);
