/**
 * Fresh-api-backed finished-jewellery adapter.
 *
 * Gemstones and settings already had storefront adapters; finished products
 * (ready-made pieces and sets) did not. These functions expose the same
 * read-only fresh-api surface the admin console uses, with no invented fields:
 * anything the row does not carry stays null.
 */
import 'server-only';

const FRESH_API_URL = process.env['FRESH_API_URL'] ?? 'http://127.0.0.1:3010';

export interface FreshProductRow {
  ref: string;
  slug: string;
  name: string;
  kind: string;
  price_amount: string | number | null;
  currency: string;
  status: string;
  jewellery_type: string | null;
  set_weight_ct: string | number | null;
  set_pieces: number | null;
  gemstone_ref: string | null;
  gemstone_kind: string | null;
  variety_slug: string | null;
  colour: string | null;
  primary_image: string | null;
}

export interface FreshProductMember {
  position: number;
  gemstone_id: number | string | null;
  gemstone_ref: string | null;
  gemstone_name: string | null;
  weight_ct: string | number | null;
  length_mm: string | number | null;
  width_mm: string | number | null;
  depth_mm: string | number | null;
  note: string | null;
}

export interface FreshProductDetail extends FreshProductRow {
  description: string | null;
  making_fee_amount: string | number | null;
  setting_ref: string | null;
  setting_name: string | null;
  setting_sku: string | null;
  gemstone_name: string | null;
  gemstone_weight_ct: string | number | null;
  media: Array<{ role: string; kind: string; url: string; position: number }>;
  set_members: FreshProductMember[];
}

async function freshGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${FRESH_API_URL}${path}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getFreshProducts(limit = 200): Promise<FreshProductRow[]> {
  const data = await freshGet<{ items: FreshProductRow[] }>(
    `/api/v1/catalogue/products?limit=${Math.min(Math.max(limit, 1), 200)}`,
  );
  return data?.items ?? [];
}

/** Every non-archived product (285 today); the API caps a page at 200. */
export async function getAllFreshProducts(): Promise<FreshProductRow[]> {
  const rows: FreshProductRow[] = [];
  for (let offset = 0; offset < 2000; offset += 200) {
    const page = await freshGet<{ items: FreshProductRow[] }>(
      `/api/v1/catalogue/products?limit=200&offset=${offset}`,
    );
    const items = page?.items ?? [];
    rows.push(...items);
    if (items.length < 200) break;
  }
  return rows;
}

export async function getFreshProductBySlug(slug: string): Promise<FreshProductDetail | null> {
  const key = slug.trim();
  if (!key) return null;
  return freshGet<FreshProductDetail>(`/api/v1/catalogue/products/${encodeURIComponent(key)}`);
}

export function productKindLabel(kind: string): string {
  if (kind === 'READY_MADE') return 'Ready-made';
  if (kind === 'SET') return 'Set';
  if (kind === 'CONFIGURED') return 'Configured';
  return kind;
}
