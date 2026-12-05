/**
 * apps/web/src/components/mgh/operator/admin-api.spec.ts
 *
 * The one transport the four governance screens share. The screens depend on
 * three behaviours: the `{ data, meta }` unwrap, the refusal message carried
 * verbatim from `{ error: { message } }`, and an honest unreachable result
 * instead of a thrown promise.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { adminApi } from './admin-api.js';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('adminApi', () => {
  it('unwraps data and reads the pagination meta', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({
      data: [{ id: 'row-1' }],
      meta: { total: 328, limit: 50, offset: 0 },
    }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await adminApi<Array<{ id: string }>>('/api/v1/admin/conflicts?resolved=false');

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(1);
      expect(result.meta?.total).toBe(328);
    }
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/conflicts?resolved=false',
      expect.objectContaining({ cache: 'no-store', credentials: 'same-origin' }),
    );
  });

  it('returns the refusal message verbatim', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({
      error: { code: 'FORBIDDEN', message: 'Not permitted.' },
    }, 403)));

    const result = await adminApi('/api/v1/admin/derived-identities');

    expect(result).toEqual({ ok: false, status: 403, message: 'Not permitted.' });
  });

  it('explains a 409 without inventing a cause', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({
      error: { code: 'CONFLICT_ALREADY_RESOLVED', message: 'This conflict already has a resolution.' },
    }, 409)));

    const result = await adminApi('/api/v1/admin/conflicts/x/resolve', { method: 'POST', body: '{}' });

    expect(result).toEqual({
      ok: false,
      status: 409,
      message: 'This conflict already has a resolution.',
    });
  });

  it('keeps a money total as text when the endpoint returns it as a decimal string', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({
      data: [{ id: '1', amount: '850.00' }],
      meta: { total: '850.00', from: null, to: null },
    })));

    const result = await adminApi<Array<{ id: string }>>('/api/v1/vendor/statement');

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.meta?.total).toBeUndefined();
      expect(result.meta?.totalText).toBe('850.00');
    }
  });

  it('reports an unreachable service without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('fetch failed');
    }));

    const result = await adminApi('/api/v1/admin/import-batches');

    expect(result).toEqual({ ok: false, status: 0, message: 'The service is unreachable.' });
  });
});
