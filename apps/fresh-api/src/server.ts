// F3-V vendor portal + F3-AUTH + storefront read APIs — fresh clean schema.
// DEV service: binds to 127.0.0.1. Admin routes use the dev bearer token
// (FRESH_ADMIN_TOKEN). Customers use real sessions (scrypt + token hashes).
// Vendors use per-vendor API keys issued once at onboarding approval.
// Storefront read APIs are public and never expose vendor-internal columns.

import http from 'node:http';
import { z } from 'zod';
import { pool, withTx, PORT, HOST, ADMIN_TOKEN, type Db } from './db.js';
import { createVendor, approveOnboarding, rejectOnboarding, suspendOnboarding, getVendor, verifyVendor, rotateVendorApiKey } from './onboarding.js';
import { approveSubmission, rejectSubmission, holdSubmission, releaseSubmission, listSubmissions } from './submissions.js';
import { StateError, ConflictError, VocabError, gemstoneSubmissionSchema, settingSubmissionSchema, productSubmissionSchema } from './validation.js';
import { registerCustomer, loginCustomer, logoutCustomer, me } from './auth-handlers.js';
import { resolveSession } from './auth.js';
import { requestPasswordReset, resetPassword, changePassword } from './password-resets.js';
import { issueVerification, verifyEmail } from './email-verification.js';
import { listAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } from './addresses.js';
import { dispatchOutbox, outboxSummary, listOutbox } from './mail.js';
import { listCustomerOrders, updateCustomerProfile, listCustomerFavourites, replaceCustomerFavourites } from './account.js';
import { addCertificate, listVendorCertificates, removeCertificate, listCertificates, verifyCertificate } from './certificates.js';
import {
  listGemstones, gemstoneDetail, listProducts, productDetail, listSettings,
  varietiesWithCounts, familiesWithCounts, listMetals, listShapes, listColours,
  listOrigins, settingsByDesign, settingDetailByCode, listAssets, catalogueExists, sitemapPage,
} from './storefront.js';
import { conciergeQuery } from './concierge.js';
import { sweepMaintenance } from './maintenance.js';
import {
  getOrCreateCart, viewCart, addProductToCart, addGemstoneToCart, updateCartItem, removeCartItem,
  checkoutCart, quoteCart, payOrder, getOrderAuthorized, cancelOrder, listOrders, type CheckoutInput,
} from './commerce.js';
import { createConfiguration, getConfiguration, addConfigurationToCart } from './configurations.js';
import { vendorInventory, updateItemStatus, updateItemQuantity } from './inventory.js';
import { vendorAnalytics } from './vendor-analytics.js';
import { uploadImage, deleteImage } from './images.js';
import {
  adminStats, adminInventory, adminUpdateItemStatus, adminUpdateItemQuantity, adminOrderDetail,
  adminVendorsList, listLeads, createLead, updateLeadStatus, unsubscribeLead,
  updateOrderStatus, addFulfillment, recordRefund,
  listDiscounts, createDiscount, updateDiscount, listAudit,
} from './admin.js';
import { log, requestId } from './logging.js';
import { readMedia } from './media.js';
import { recordRequest, renderMetrics } from './metrics.js';
import { parseTraceparent, traceparentOf } from './tracing.js';
import { exporterConfigured, flushSpans, recordSpan, requestSpan } from './otel.js';
import crypto from 'node:crypto';
import { checkRateLimitShared } from './rate-limit.js';
import {
  vendorLogin, resolveVendorSession, revokeVendorSession, setupVendorPassword,
  adminLogin, resolveAdminSession, revokeAdminSession,
  adminVerifyTotp, adminTotpStatus, adminTotpSetup, adminTotpEnable, adminTotpDisable,
} from './vendor-auth.js';

if (!process.env['DATABASE_URL']) {
  console.error('FATAL: DATABASE_URL is required');
  process.exit(2);
}
if (!ADMIN_TOKEN) {
  console.error('FATAL: FRESH_ADMIN_TOKEN is required (dev bearer token for admin routes)');
  process.exit(2);
}

const ADMIN_PASSWORD = process.env['FRESH_ADMIN_PASSWORD'] ?? 'maihan-admin-dev';

function adminSessionToken(): string {
  return crypto.createHmac('sha256', ADMIN_PASSWORD).update('maihan-admin-session-v1').digest('hex');
}

const submissionSchemas = { gemstone: gemstoneSubmissionSchema, setting: settingSubmissionSchema, product: productSubmissionSchema } as const;

type Ctx = { method: string; path: string; query: URLSearchParams; body: unknown; headers: http.IncomingHttpHeaders };
type Handler = (ctx: Ctx, params: Record<string, string>) => Promise<{ status: number; json: unknown }>;

const ok = (json: unknown): { status: number; json: unknown } => ({ status: 200, json });
const created = (json: unknown): { status: number; json: unknown } => ({ status: 201, json });
const notFound = (what: string): { status: number; json: unknown } => ({ status: 404, json: { error: `${what} not found` } });

const DEV_ADMIN_FALLBACK =
  process.env['MAIHAN_ENV'] !== 'production' || process.env['ALLOW_DEV_ADMIN_TOKEN'] === '1';

async function requireAdmin(ctx: Ctx): Promise<void> {
  const auth = ctx.headers.authorization ?? '';
  const token = auth.replace(/^Bearer\s+/i, '');
  const envAllowed =
    DEV_ADMIN_FALLBACK && (token === ADMIN_TOKEN || token === adminSessionToken());
  if (envAllowed) return;
  const session = await resolveAdminSession(pool, auth);
  if (session) return;
  const e = new Error('admin bearer token required') as Error & { status?: number };
  e.status = 401;
  throw e;
}

// NOTE: requireAdmin stays sync for env-token compatibility; the admin/login
// endpoint verifies against the DB and returns the derived session token.
// Both paths work — the DB path is the production pattern.

async function requireCustomer(ctx: Ctx) {
  const session = await resolveSession(pool, ctx.headers.authorization);
  if (!session) {
    const e = new Error('authentication required') as Error & { status?: number };
    e.status = 401;
    throw e;
  }
  return session;
}

async function requireVendor(ctx: Ctx) {
  const session = await resolveVendorSession(pool, ctx.headers.authorization);
  if (!session) {
    const e = new Error('vendor authentication required') as Error & { status?: number };
    e.status = 401;
    throw e;
  }
  return session;
}

async function assertVendorOrAdmin(ctx: Ctx, code: string): Promise<void> {
  const session = await resolveVendorSession(pool, ctx.headers.authorization);
  if (session && session.vendorCode === code.toUpperCase()) return;
  try {
    await requireAdmin(ctx);
    return;
  } catch {
    // fall through to the explicit authentication error
  }
  const e = new Error('vendor or admin authentication required') as Error & { status?: number };
  e.status = 401;
  throw e;
}

async function requireVendorForCode(ctx: Ctx, code: string): Promise<{ code: string }> {
  const session = await resolveVendorSession(pool, ctx.headers.authorization);
  if (session) {
    if (session.vendorCode !== code.toUpperCase()) {
      const e = new Error('vendor code mismatch') as Error & { status?: number };
      e.status = 403;
      throw e;
    }
    return { code: session.vendorCode };
  }
  const key = typeof ctx.headers['x-vendor-key'] === 'string' ? ctx.headers['x-vendor-key'] : undefined;
  await verifyVendor(pool, code, key);
  return { code: code.toUpperCase() };
}

async function requireAdminSession(ctx: Ctx) {
  const session = await resolveAdminSession(pool, ctx.headers.authorization);
  if (!session) {
    const e = new Error('admin session required') as Error & { status?: number };
    e.status = 401;
    throw e;
  }
  return session;
}

const routes: Array<{ method: string; pattern: RegExp; handler: Handler }> = [
  { method: 'GET', pattern: /^\/healthz$/, handler: async () => ok({ ok: true, service: 'fresh-api' }) },

  // vendor auth (email + password → session)
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/login$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      const e = new Error('email and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const r = await withTx((c) => vendorLogin(c, body.email!, body.password!, ctx.headers['user-agent'] ?? null));
    return ok({ token: r.token, vendor: r.vendor });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/setup$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { vendor_code?: string; api_key?: string; password?: string };
    if (!body.vendor_code || !body.api_key || !body.password) {
      const e = new Error('vendor_code, api_key and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const r = await withTx((c) => setupVendorPassword(c, body.vendor_code!, body.api_key!, body.password!, ctx.headers['user-agent'] ?? null));
    return ok({ token: r.token, vendor: r.vendor });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/logout$/, handler: async (ctx) => {
    const session = await resolveVendorSession(pool, ctx.headers.authorization);
    if (session) await withTx(async (c: Db) => { await revokeVendorSession(c, session.sessionId); });
    return ok({ logged_out: true });
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendor\/auth\/me$/, handler: async (ctx) => {
    const session = await resolveVendorSession(pool, ctx.headers.authorization);
    if (!session) {
      const e = new Error('authentication required') as Error & { status?: number }; e.status = 401; throw e;
    }
    return ok(await getVendor(pool, session.vendorCode));
  } },

  // admin auth (email + password → session)
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/login$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      const e = new Error('email and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const r = await withTx((c) => adminLogin(c, body.email!, body.password!, ctx.headers['user-agent'] ?? null));
    return ok(r);
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/logout$/, handler: async (ctx) => {
    const session = await resolveAdminSession(pool, ctx.headers.authorization);
    if (session) await withTx((c) => revokeAdminSession(c, session.sessionId));
    return ok({ logged_out: true });
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/auth\/me$/, handler: async (ctx) => {
    const session = await resolveAdminSession(pool, ctx.headers.authorization);
    if (!session) {
      const e = new Error('authentication required') as Error & { status?: number }; e.status = 401; throw e;
    }
    return ok({ email: session.email, role: session.role });
  } },

  // admin session (dev password -> derived session token)
  { method: 'POST', pattern: /^\/api\/v1\/admin\/login$/, handler: async (ctx) => {
    if (!DEV_ADMIN_FALLBACK) {
      const e = new Error('password login is disabled in this environment — use /admin/auth/login') as Error & { status?: number };
      e.status = 403;
      throw e;
    }
    const body = (ctx.body ?? {}) as { password?: string };
    if (!body.password || body.password !== ADMIN_PASSWORD) {
      const e = new Error('invalid admin password') as Error & { status?: number };
      e.status = 401;
      throw e;
    }
    return ok({ token: adminSessionToken() });
  } },

  // commerce — carts
  { method: 'POST', pattern: /^\/api\/v1\/carts$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { token?: string };
    return created(await withTx((c) => getOrCreateCart(c, body.token)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})$/, handler: async (_ctx, p) => {
    const cart = await withTx((c) => viewCart(c, p.token!));
    return ok(cart);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})\/quote$/, handler: async (ctx, p) =>
    ok(await withTx((c) => quoteCart(c, p.token!, {
      country: ctx.query.get('country'),
      discount_code: ctx.query.get('discount'),
    }))) },
  { method: 'POST', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})\/items$/, handler: async (ctx, p) => {
    const body = (ctx.body ?? {}) as { ref?: string; gemstone_ref?: string; quantity?: number; configuration_code?: string };
    if (body.configuration_code) {
      await withTx(async (c) => addConfigurationToCart(c, p.token!, body.configuration_code ?? ''));
      return ok(await withTx((c) => viewCart(c, p.token!)));
    }
    const gemRef = body.gemstone_ref ?? (/^[GP]-[A-Z0-9-]+$/i.test(body.ref ?? '') ? body.ref : null);
    if (gemRef) {
      return ok(await withTx((c) => addGemstoneToCart(c, p.token!, gemRef)));
    }
    if (!body.ref) {
      const e = new Error('ref, gemstone_ref or configuration_code is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => addProductToCart(c, p.token!, body.ref!, Number(body.quantity) || 1)));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})\/items\/(?<itemId>\d+)$/, handler: async (ctx, p) => {
    const body = (ctx.body ?? {}) as { quantity?: number };
    return ok(await withTx((c) => updateCartItem(c, p.token!, Number(p.itemId), Number(body.quantity ?? 1))));
  } },
  { method: 'DELETE', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})\/items\/(?<itemId>\d+)$/, handler: async (_ctx, p) =>
    ok(await withTx((c) => removeCartItem(c, p.token!, Number(p.itemId)))) },

  // commerce — checkout + orders
  // DYO configurations
  { method: 'POST', pattern: /^\/api\/v1\/configurations$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { settingSku?: string; gemRef?: string; jewelleryType?: string; options?: { metal?: string; ringSize?: string } };
    if (!body.settingSku || !body.gemRef) {
      const e = new Error('settingSku and gemRef are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const r = await withTx((c) => createConfiguration(c, {
      settingSku: body.settingSku!, gemRef: body.gemRef!,
      jewelleryType: body.jewelleryType, options: body.options,
    }));
    const dossier = await withTx((c) => getConfiguration(c, r.code));
    return created({ code: r.code, quote: { total: r.total, currency: r.currency, gemstoneComponent: r.gemstoneComponent, settingComponent: r.settingComponent }, configuration: dossier });
  } },
  { method: 'GET', pattern: /^\/api\/v1\/configurations\/(?<code>DYO-\d{4})$/, handler: async (_ctx, p) => {
    const dossier = await withTx((c) => getConfiguration(c, p.code!));
    return dossier ? ok(dossier) : notFound(`configuration ${p.code}`);
  } },
  { method: 'POST', pattern: /^\/api\/v1\/carts\/(?<token>[a-f0-9-]{36})\/checkout$/, handler: async (ctx, p) => {
    const body = (ctx.body ?? {}) as Partial<CheckoutInput>;
    if (!body.email || !body.shipping_address) {
      const e = new Error('email and shipping_address are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const input: CheckoutInput = {
      email: body.email,
      shipping_address: body.shipping_address,
      billing_address: body.billing_address ?? null,
      customer_note: body.customer_note ?? null,
      discount_code: body.discount_code ?? null,
    };
    return created(await withTx((c) => checkoutCart(c, p.token!, input)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/orders\/(?<number>MG-\d{4}-\d{6})\/pay$/, handler: async (_ctx, p) =>
    ok(await withTx((c) => payOrder(c, p.number!))) },
  { method: 'GET', pattern: /^\/api\/v1\/orders\/(?<number>MG-\d{4}-\d{6})$/, handler: async (ctx, p) => {
    const token = ctx.query.get('token')
      ?? (typeof ctx.headers['x-order-token'] === 'string' ? ctx.headers['x-order-token'] : null);
    const session = await resolveSession(pool, ctx.headers.authorization);
    const order = await withTx((c) => getOrderAuthorized(c, p.number!, {
      token,
      customer: session ? { id: session.customerId, email: session.email } : null,
    }));
    // 404 for both unknown orders and missing credentials: no enumeration.
    return order ? ok(order) : notFound(`order ${p.number}`);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/orders$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => listOrders(c, Number(ctx.query.get('limit') ?? 50), Number(ctx.query.get('offset') ?? 0))));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/orders\/(?<number>MG-\d{4}-\d{6})$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const d = await withTx((c) => adminOrderDetail(c, p.number!));
    return d ? ok(d) : notFound(`order ${p.number}`);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/stats$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => adminStats(c)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/inventory$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => adminInventory(c, {
      q: ctx.query.get('q') ?? undefined, status: ctx.query.get('status') ?? undefined,
      kind: ctx.query.get('kind') ?? undefined,
      limit: Number(ctx.query.get('limit') ?? 50), offset: Number(ctx.query.get('offset') ?? 0),
    })));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/admin\/inventory\/(?<ref>[A-Za-z0-9-]+)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const body = (ctx.body ?? {}) as { status?: string; quantity?: number };
    if (body.quantity !== undefined) {
      await withTx((c) => adminUpdateItemQuantity(c, p.ref!, Number(body.quantity)));
      return ok({ ref: p.ref, quantity: Number(body.quantity) });
    }
    if (!body.status) {
      const e = new Error('status or quantity is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    await withTx((c) => adminUpdateItemStatus(c, p.ref!, body.status!));
    return ok({ ref: p.ref, status: body.status });
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/vendors$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => adminVendorsList(c)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/leads$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => listLeads(c, ctx.query.get('status') ?? undefined)));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/admin\/leads\/(?<id>\d+)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const body = (ctx.body ?? {}) as { status?: string };
    await withTx((c) => updateLeadStatus(c, Number(p.id), body.status ?? 'CONTACTED'));
    return ok({ id: Number(p.id), status: body.status });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/concierge$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { query?: string };
    return ok(await conciergeQuery(pool, body.query ?? ''));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/leads\/unsubscribe$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string };
    if (!body.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      const e = new Error('a valid email is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    await withTx((c) => unsubscribeLead(c, body.email!));
    return ok({ ok: true, message: 'unsubscribed' });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/leads$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string; name?: string; source?: string; note?: string };
    if (!body.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      const e = new Error('a valid email is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    const source = body.source ?? 'newsletter';
    if (!['newsletter', 'viewing_request', 'contact'].includes(source)) {
      const e = new Error(`unsupported lead source '${source}'`) as Error & { status?: number }; e.status = 422; throw e;
    }
    const note = body.note ? String(body.note).slice(0, 2000) : null;
    const id = await withTx((c) => createLead(c, body.email!, body.name ?? null, source, note));
    return created({ ok: true, id, message: 'subscribed' });
  } },

  // auth (customer) ----------------------------------------------------------
  { method: 'POST', pattern: /^\/api\/v1\/auth\/register$/, handler: async (ctx) =>
    created(await registerCustomer(ctx.body, ctx.headers['user-agent'] ?? null)) },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/login$/, handler: async (ctx) =>
    ok(await loginCustomer(ctx.body, ctx.headers['user-agent'] ?? null)) },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/logout$/, handler: async (ctx) =>
    ok(await logoutCustomer(ctx.headers.authorization)) },
  { method: 'GET', pattern: /^\/api\/v1\/auth\/me$/, handler: async (ctx) =>
    ok(await me(ctx.headers.authorization)) },

  // storefront reads (public) -------------------------------------------------
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/varieties$/, handler: async () => ok(await varietiesWithCounts(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/sitemap$/, handler: async (ctx) =>
    ok(await sitemapPage(
      pool,
      ctx.query.get('kind') ?? '',
      Number(ctx.query.get('offset') ?? 0),
      Number(ctx.query.get('limit') ?? 5000),
    )) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/exists$/, handler: async (ctx) =>
    ok(await catalogueExists(pool, ctx.query.get('kind') ?? '', ctx.query.get('key') ?? '')) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/families$/, handler: async () => ok(await familiesWithCounts(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/gemstones$/, handler: async (ctx) => ok(await listGemstones(pool, ctx.query)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/gemstones\/(?<ref>[GP]-[A-Z0-9-]+)$/, handler: async (_ctx, p) => {
    const d = await gemstoneDetail(pool, p.ref!);
    return d ? ok(d) : notFound(`gemstone ${p.ref}`);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/products$/, handler: async (ctx) => ok(await listProducts(pool, ctx.query)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/products\/(?<ref>(?:J|T)-[A-Z0-9-]+)$/, handler: async (_ctx, p) => {
    const d = await productDetail(pool, p.ref!);
    return d ? ok(d) : notFound(`product ${p.ref}`);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/settings$/, handler: async (ctx) => ok(await listSettings(pool, ctx.query)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/settings\/design\/(?<design>[A-Za-z0-9-]+)$/, handler: async (_ctx, p) => ok(await settingsByDesign(pool, p.design!)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/settings\/(?<key>S-[A-Za-z0-9-]+)$/, handler: async (_ctx, p) => {
    const d = await settingDetailByCode(pool, p.key!);
    return d ? ok(d) : notFound(`setting ${p.key}`);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/metals$/, handler: async () => ok(await listMetals(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/shapes$/, handler: async () => ok(await listShapes(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/colours$/, handler: async () => ok(await listColours(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/origins$/, handler: async () => ok(await listOrigins(pool)) },
  { method: 'GET', pattern: /^\/api\/v1\/catalogue\/assets$/, handler: async (ctx) => ok(await listAssets(pool, ctx.query)) },

  // vendors -------------------------------------------------------------------
  { method: 'POST', pattern: /^\/api\/v1\/vendors$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    const r = await withTx((c) => createVendor(c, ctx.body));
    return created(r);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})$/, handler: async (ctx, p) => {
    await assertVendorOrAdmin(ctx, p.code!);
    return ok(await getVendor(pool, p.code!));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/onboarding\/(?<code>V-[A-Za-z]{2}-\d{3})\/(?<action>approve|reject|suspend)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const note = (ctx.body as { note?: string } | null)?.note ?? null;
    if (p.action === 'approve') {
      const r = await withTx((c) => approveOnboarding(c, p.code!, 'admin'));
      return ok({ ...r, note: 'store the API key now — it is shown once' });
    }
    await withTx(async (c) => {
      if (p.action === 'reject') await rejectOnboarding(c, p.code!, note ?? 'no reason given', 'admin');
      else await suspendOnboarding(c, p.code!, note ?? 'suspended', 'admin');
    });
    return ok(await getVendor(pool, p.code!));
  } },

  { method: 'POST', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/api-key$/, handler: async (ctx, p) => {
    const v = await requireVendor(ctx);
    if (v.vendorCode !== p.code!.toUpperCase()) {
      const e = new Error('vendor code mismatch') as Error & { status?: number }; e.status = 403; throw e;
    }
    const r = await withTx((c) => rotateVendorApiKey(c, v.vendorCode, v.vendorCode));
    return ok({ ...r, note: 'store the API key now — it is shown once' });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/submissions$/, handler: async (ctx, p) => {
    // Vendor auth: session token OR API key (both valid for submissions)
    await requireVendorForCode(ctx, p.code!);
    const body = (ctx.body ?? {}) as { submission_kind?: string };
    const kind = body.submission_kind;
    const schema = submissionSchemas[kind as keyof typeof submissionSchemas];
    if (!schema) {
      const e = new Error('submission_kind must be one of gemstone | setting | product') as Error & { status?: number };
      e.status = 422;
      throw e;
    }
    const payload = schema.parse(body);
    const r = await withTx(async (c: Db) => {
      const { rows } = await c.query(`SELECT id FROM fresh.vendors WHERE code = $1`, [p.code!.toUpperCase()]);
      const inserted = await c.query(
        `INSERT INTO fresh.vendor_submissions (vendor_id, submission_kind, payload, status, vendor_ref)
         VALUES ($1,$2,$3::jsonb,'SUBMITTED',$4) RETURNING id`,
        [rows[0]!.id, kind, JSON.stringify(payload), payload.vendor_ref],
      );
      return { submission_id: Number(inserted.rows[0]!.id) };
    });
    return created(r);
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    const vid = Number((await pool.query(`SELECT id FROM fresh.vendors WHERE code = $1`, [p.code!.toUpperCase()])).rows[0]?.id);
    return ok(await vendorInventory(pool, vid));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/analytics$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    const vid = Number((await pool.query(`SELECT id FROM fresh.vendors WHERE code = $1`, [p.code!.toUpperCase()])).rows[0]?.id);
    return ok(await vendorAnalytics(pool, vid));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)\/images$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    const body = (ctx.body ?? {}) as { image?: string; alt?: string };
    if (!body.image) {
      const e = new Error('image (base64 data URL or HTTPS URL) is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return created(await uploadImage(pool, p.code!, p.ref!, body.image, body.alt));
  } },
  { method: 'DELETE', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)\/images\/(?<assetId>\d+)$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    await withTx(async (c: Db) => deleteImage(c, p.code!, p.ref!, Number(p.assetId)));
    return ok({ deleted: true });
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    const body = (ctx.body ?? {}) as { status?: string; quantity?: number };
    const vid = Number((await pool.query(`SELECT id FROM fresh.vendors WHERE code = $1`, [p.code!.toUpperCase()])).rows[0]?.id);
    if (body.quantity !== undefined) {
      await withTx((c) => updateItemQuantity(c, vid, p.ref!, Number(body.quantity)));
      return ok({ ref: p.ref, quantity: Number(body.quantity) });
    }
    if (!body.status) {
      const e = new Error('status or quantity is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    await withTx((c) => updateItemStatus(c, vid, p.ref!, body.status!));
    return ok({ ref: p.ref, status: body.status });
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/submissions$/, handler: async (ctx, p) => {
    await requireVendorForCode(ctx, p.code!);
    return ok(await listSubmissions(pool, ctx.query.get('status'), p.code!));
  } },

  { method: 'GET', pattern: /^\/api\/v1\/admin\/submissions$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await listSubmissions(pool, ctx.query.get('status'), ctx.query.get('vendor'), Number(ctx.query.get('limit') ?? 100), Number(ctx.query.get('offset') ?? 0)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/submissions\/(?<id>\d+)\/(?<action>approve|reject)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const id = Number(p.id);
    if (p.action === 'approve') return ok(await withTx((c) => approveSubmission(c, id, 'admin')));
    const note = (ctx.body as { note?: string } | null)?.note ?? 'no reason given';
    await withTx((c) => rejectSubmission(c, id, note, 'admin'));
    return ok({ id, status: 'REJECTED' });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/submissions\/(?<id>\d+)\/(?<action>hold|release)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const id = Number(p.id);
    if (p.action === 'hold') {
      const note = (ctx.body as { note?: string } | null)?.note ?? 'on hold';
      await withTx((c) => holdSubmission(c, id, note, 'admin'));
      return ok({ id, status: 'HOLD' });
    }
    await withTx((c) => releaseSubmission(c, id, 'admin'));
    return ok({ id, status: 'SUBMITTED' });
  } },

  // customer account -----------------------------------------------------------
  { method: 'GET', pattern: /^\/api\/v1\/auth\/orders$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    return ok(await listCustomerOrders(pool, s.customerId, s.email));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/auth\/me$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    const body = (ctx.body ?? {}) as { first_name?: string; last_name?: string; phone?: string };
    return ok(await withTx((c) => updateCustomerProfile(c, s.customerId, body)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/auth\/favourites$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    return ok(await listCustomerFavourites(pool, s.customerId));
  } },
  { method: 'PUT', pattern: /^\/api\/v1\/auth\/favourites$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    const body = (ctx.body ?? {}) as { refs?: string[] };
    if (!Array.isArray(body.refs)) {
      const e = new Error('refs must be an array') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => replaceCustomerFavourites(c, s.customerId, body.refs!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/change-password$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    const body = (ctx.body ?? {}) as { current_password?: string; new_password?: string };
    if (!body.current_password || !body.new_password) {
      const e = new Error('current_password and new_password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => changePassword(c, 'CUSTOMER', s.customerId, body.current_password!, body.new_password!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/verify-email$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { token?: string };
    if (!body.token) {
      const e = new Error('token is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => verifyEmail(c, body.token!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/resend-verification$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    return ok(await withTx((c) => issueVerification(c, s.customerId, s.email)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/auth\/addresses$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    return ok(await listAddresses(pool, s.customerId));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/addresses$/, handler: async (ctx) => {
    const s = await requireCustomer(ctx);
    return created(await withTx((c) => createAddress(c, s.customerId, (ctx.body ?? {}) as never)));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/auth\/addresses\/(?<id>\d+)$/, handler: async (ctx, p) => {
    const s = await requireCustomer(ctx);
    return ok(await withTx((c) => updateAddress(c, s.customerId, Number(p.id), (ctx.body ?? {}) as never)));
  } },
  { method: 'DELETE', pattern: /^\/api\/v1\/auth\/addresses\/(?<id>\d+)$/, handler: async (ctx, p) => {
    const s = await requireCustomer(ctx);
    return ok(await withTx((c) => deleteAddress(c, s.customerId, Number(p.id))));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/addresses\/(?<id>\d+)\/default$/, handler: async (ctx, p) => {
    const s = await requireCustomer(ctx);
    return ok(await withTx((c) => setDefaultAddress(c, s.customerId, Number(p.id))));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/request-reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string };
    if (!body.email) {
      const e = new Error('email is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => requestPasswordReset(c, 'CUSTOMER', body.email!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { token?: string; password?: string };
    if (!body.token || !body.password) {
      const e = new Error('token and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => resetPassword(c, 'CUSTOMER', body.token!, body.password!)));
  } },

  // vendor credentials + certificates -----------------------------------------
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/request-reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string };
    if (!body.email) {
      const e = new Error('email is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => requestPasswordReset(c, 'VENDOR', body.email!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { token?: string; password?: string };
    if (!body.token || !body.password) {
      const e = new Error('token and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => resetPassword(c, 'VENDOR', body.token!, body.password!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendor\/auth\/change-password$/, handler: async (ctx) => {
    const v = await requireVendor(ctx);
    const body = (ctx.body ?? {}) as { current_password?: string; new_password?: string };
    if (!body.current_password || !body.new_password) {
      const e = new Error('current_password and new_password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => changePassword(c, 'VENDOR', v.vendorId, body.current_password!, body.new_password!)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)\/certificates$/, handler: async (ctx, p) => {
    const v = await requireVendor(ctx);
    if (v.vendorCode !== p.code!.toUpperCase()) {
      const e = new Error('vendor code mismatch') as Error & { status?: number }; e.status = 403; throw e;
    }
    return ok(await listVendorCertificates(pool, v.vendorCode, p.ref!));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)\/certificates$/, handler: async (ctx, p) => {
    const v = await requireVendor(ctx);
    if (v.vendorCode !== p.code!.toUpperCase()) {
      const e = new Error('vendor code mismatch') as Error & { status?: number }; e.status = 403; throw e;
    }
    return created(await withTx((c) => addCertificate(c, v.vendorCode, p.ref!, (ctx.body ?? {}) as { agency: string; cert_no: string; url?: string; issued_at?: string }, v.vendorCode)));
  } },
  { method: 'DELETE', pattern: /^\/api\/v1\/vendors\/(?<code>V-[A-Za-z]{2}-\d{3})\/inventory\/(?<ref>[A-Za-z0-9-]+)\/certificates\/(?<id>\d+)$/, handler: async (ctx, p) => {
    const v = await requireVendor(ctx);
    if (v.vendorCode !== p.code!.toUpperCase()) {
      const e = new Error('vendor code mismatch') as Error & { status?: number }; e.status = 403; throw e;
    }
    return ok(await withTx((c) => removeCertificate(c, v.vendorCode, p.ref!, Number(p.id), v.vendorCode)));
  } },

  // admin credentials + operations ---------------------------------------------
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/request-reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { email?: string };
    if (!body.email) {
      const e = new Error('email is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => requestPasswordReset(c, 'ADMIN', body.email!)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/2fa\/verify$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { challenge_token?: string; code?: string };
    if (!body.challenge_token || !body.code) {
      const e = new Error('challenge_token and code are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => adminVerifyTotp(c, body.challenge_token!, body.code!)));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/auth\/2fa\/status$/, handler: async (ctx) => {
    const s = await requireAdminSession(ctx);
    return ok(await adminTotpStatus(pool, s.adminId));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/2fa\/setup$/, handler: async (ctx) => {
    const s = await requireAdminSession(ctx);
    return ok(await withTx((c) => adminTotpSetup(c, s.adminId, s.email)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/2fa\/enable$/, handler: async (ctx) => {
    const s = await requireAdminSession(ctx);
    const code = (ctx.body as { code?: string } | null)?.code ?? '';
    return ok(await withTx((c) => adminTotpEnable(c, s.adminId, code)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/2fa\/disable$/, handler: async (ctx) => {
    const s = await requireAdminSession(ctx);
    const code = (ctx.body as { code?: string } | null)?.code ?? '';
    return ok(await withTx((c) => adminTotpDisable(c, s.adminId, code)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/reset$/, handler: async (ctx) => {
    const body = (ctx.body ?? {}) as { token?: string; password?: string };
    if (!body.token || !body.password) {
      const e = new Error('token and password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => resetPassword(c, 'ADMIN', body.token!, body.password!)));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/admin\/orders\/(?<number>MG-\d{4}-\d{6})$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const body = (ctx.body ?? {}) as { status?: string };
    if (!body.status) {
      const e = new Error('status is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => updateOrderStatus(c, p.number!, body.status!, 'admin')));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/orders\/(?<number>MG-\d{4}-\d{6})\/fulfillment$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const body = (ctx.body ?? {}) as { carrier?: string; tracking_number?: string };
    if (!body.carrier || !body.tracking_number) {
      const e = new Error('carrier and tracking_number are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => addFulfillment(c, p.number!, body.carrier!, body.tracking_number!, 'admin')));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/orders\/(?<number>MG-\d{4}-\d{6})\/refund$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const body = (ctx.body ?? {}) as { amount?: number; reason?: string };
    if (typeof body.amount !== 'number') {
      const e = new Error('amount is required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => recordRefund(c, p.number!, body.amount!, body.reason ?? 'no reason given', 'admin')));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/orders\/(?<number>MG-\d{4}-\d{6})\/cancel$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const reason = (ctx.body as { reason?: string } | null)?.reason ?? 'no reason given';
    return ok(await withTx((c) => cancelOrder(c, p.number!, reason, 'admin')));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/certificates$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await listCertificates(pool, ctx.query.get('status')));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/certificates\/(?<id>\d+)\/verify$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    const verified = (ctx.body as { verified?: 'UNVERIFIED' | 'VERIFIED' | 'FLAGGED' } | null)?.verified ?? 'VERIFIED';
    return ok(await withTx((c) => verifyCertificate(c, Number(p.id), verified, 'admin')));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/discounts$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await listDiscounts(pool));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/discounts$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return created(await withTx((c) => createDiscount(c, (ctx.body ?? {}) as { code: string; kind: 'PERCENT' | 'FIXED'; value: number }, 'admin')));
  } },
  { method: 'PATCH', pattern: /^\/api\/v1\/admin\/discounts\/(?<id>\d+)$/, handler: async (ctx, p) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => updateDiscount(c, Number(p.id), (ctx.body ?? {}) as Record<string, never>, 'admin')));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/maintenance\/sweep$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await sweepMaintenance());
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/outbox$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok({ summary: await outboxSummary(pool), items: await listOutbox(pool, Number(ctx.query.get('limit') ?? 50)) });
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/outbox\/dispatch$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await withTx((c) => dispatchOutbox(c, Number(ctx.query.get('limit') ?? 50))));
  } },
  { method: 'GET', pattern: /^\/api\/v1\/admin\/audit$/, handler: async (ctx) => {
    await requireAdmin(ctx);
    return ok(await listAudit(pool, Number(ctx.query.get('limit') ?? 100)));
  } },
  { method: 'POST', pattern: /^\/api\/v1\/admin\/auth\/change-password$/, handler: async (ctx) => {
    const s = await requireAdminSession(ctx);
    const body = (ctx.body ?? {}) as { current_password?: string; new_password?: string };
    if (!body.current_password || !body.new_password) {
      const e = new Error('current_password and new_password are required') as Error & { status?: number }; e.status = 422; throw e;
    }
    return ok(await withTx((c) => changePassword(c, 'ADMIN', s.adminId, body.current_password!, body.new_password!)));
  } },
];

const ALLOWED_ORIGINS = (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',').map((o) => o.trim()).filter(Boolean);

function corsFor(origin: string | undefined): Record<string, string> {
  const allowed = origin && (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin));
  if (!allowed) return {};
  return {
    'access-control-allow-origin': origin!,
    vary: 'Origin',
    'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization, x-vendor-code, x-vendor-key',
    'access-control-max-age': '86400',
  };
}

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now();
  const rid = requestId(req.headers['x-request-id']);
  const trace = parseTraceparent(req.headers['traceparent']);
  res.setHeader('x-request-id', rid);
  res.setHeader('traceparent', traceparentOf(trace));
  res.on('finish', () => {
    const pathOnly = (req.url ?? '/').split('?')[0]!;
    recordRequest(req.method ?? 'GET', pathOnly, res.statusCode);
    recordSpan(requestSpan(trace, req.method ?? 'GET', pathOnly, res.statusCode, startedAt));
    log('info', 'request', {
      request_id: rid,
      method: req.method,
      path: (req.url ?? '/').split('?')[0],
      status: res.statusCode,
      ms: Date.now() - startedAt,
      trace_id: trace.traceId,
      span_id: trace.spanId,
      ...(trace.parentSpanId ? { parent_span_id: trace.parentSpanId } : {}),
    });
  });

  const corsHeaders = corsFor(req.headers.origin);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders).end();
    return;
  }
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/metrics') {
    res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8', ...corsHeaders }).end(renderMetrics());
    return;
  }

  // Locally stored media (served raw, immutable; proxied by the web app).
  if (req.method === 'GET' && url.pathname.startsWith('/media/')) {
    const file = decodeURIComponent(url.pathname.slice('/media/'.length));
    const media = await readMedia(file);
    if (!media) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...corsHeaders }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': media.mime,
      'cache-control': 'public, max-age=31536000, immutable',
      ...corsHeaders,
    }).end(media.data);
    return;
  }

  const MAX_BODY_BYTES = Number(process.env['MAX_BODY_BYTES'] ?? 8 * 1024 * 1024);
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_BODY_BYTES) {
    res.writeHead(413, { 'content-type': 'application/json', ...corsHeaders }).end(JSON.stringify({ error: 'request body too large' }));
    return;
  }
  const chunks: Buffer[] = [];
  let received = 0;
  for await (const c of req) {
    received += c.length;
    if (received > MAX_BODY_BYTES) {
      res.writeHead(413, { 'content-type': 'application/json', ...corsHeaders }).end(JSON.stringify({ error: 'request body too large' }));
      req.destroy();
      return;
    }
    chunks.push(c as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  let body: unknown = null;
  if (raw) {
    try { body = JSON.parse(raw); }
    catch { res.writeHead(400, { 'content-type': 'application/json', ...corsHeaders }).end('{"error":"invalid JSON body"}'); return; }
  }

  const ctx: Ctx = { method: req.method ?? 'GET', path: url.pathname, query: url.searchParams, body, headers: req.headers };
  // Rate limiting (before auth — brute-force protection)
  const ip = req.socket.remoteAddress ?? 'unknown';
  const limiter = await checkRateLimitShared(pool, ip, url.pathname, ctx.method);
  if (!limiter.allowed) {
    res.writeHead(429, {
      'content-type': 'application/json',
      'retry-after': String(limiter.retryAfterSec),
      'x-ratelimit-scope': limiter.scope,
      ...corsHeaders,
    }).end(JSON.stringify({ error: `rate limit exceeded (${limiter.scope}) — retry in ${limiter.retryAfterSec}s` }));
    return;
  }
  try {
    for (const r of routes) {
      if (r.method !== ctx.method) continue;
      const m = ctx.path.match(r.pattern);
      if (!m) continue;
      const out = await r.handler(ctx, m.groups ?? {});
      res.writeHead(out.status, { 'content-type': 'application/json', ...corsHeaders });
      res.end(JSON.stringify(out.json, null, 2));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json', ...corsHeaders }).end(JSON.stringify({ error: `no route: ${ctx.method} ${ctx.path}` }));
  } catch (e) {
    const err = e as Error & { status?: number; code?: string };
    const status = err.status
      ?? (err instanceof z.ZodError || err instanceof VocabError ? 422
        : err instanceof ConflictError ? 409
        : err instanceof StateError ? 409
        : err.code === '23505' ? 409
        : 500);
    const detail = err instanceof z.ZodError ? err.issues : err.message;
    if (status === 500) log('error', 'unhandled request error', { request_id: rid, trace_id: trace.traceId, message: err.message });
    res.writeHead(status, { 'content-type': 'application/json', ...corsHeaders }).end(JSON.stringify({ error: detail }));
  }
});

server.listen(PORT, HOST, () => console.log(`fresh-api listening on http://${HOST}:${PORT} (dev; localhost only)`));

if (exporterConfigured()) {
  const timer = setInterval(() => { void flushSpans(); }, 10_000);
  timer.unref();
}

const MAINTENANCE_MS = Number(process.env['MAINTENANCE_INTERVAL_MS'] ?? 300_000);
if (MAINTENANCE_MS > 0) {
  const timer = setInterval(() => {
    void sweepMaintenance()
      .then((report) => log('info', 'maintenance sweep', report as unknown as Record<string, unknown>))
      .catch((cause) => log('warn', 'maintenance sweep failed', { message: cause instanceof Error ? cause.message : 'unknown' }));
  }, MAINTENANCE_MS);
  timer.unref();
}

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => { server.close(() => { void flushSpans().finally(() => pool.end().then(() => process.exit(0))); }); });
}
