/**
 * apps/web/src/components/mgh/operator/admin-api.ts
 *
 * The console's one client for the `/api/v1/**` surfaces it reads: `/admin/**`
 * for the operator screens and `/vendor/**` for the partner settlement screens.
 * It follows the fetch pattern the mounted consoles already use for
 * `/api/fresh/**` (same origin, no store, JSON) and adds the one thing the v1
 * envelope needs: the `{ data, meta }` unwrap and the `{ error: { message } }`
 * refusal message.
 *
 * It is a transport helper only. It holds no capability check and no business
 * rule: the server decides, and a refusal is returned to the screen verbatim
 * so the operator reads the domain's reason instead of a generic failure.
 */
export interface AdminApiMeta {
  readonly total?: number;
  /** A decimal string when the endpoint's `total` is money, not a count. */
  readonly totalText?: string;
  readonly limit?: number;
  readonly offset?: number;
  readonly open?: number;
  readonly resolved?: number;
}

interface ErrorEnvelope {
  readonly error?: { readonly message?: string };
  readonly message?: string;
}

export type AdminApiResult<T> =
  | { readonly ok: true; readonly data: T; readonly meta: AdminApiMeta | null }
  | { readonly ok: false; readonly status: number; readonly message: string };

const numeric = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function readMeta(value: unknown): AdminApiMeta | null {
  if (!isRecord(value)) return null;
  const meta: AdminApiMeta = {
    total: numeric(value['total']),
    totalText: typeof value['total'] === 'string' ? value['total'] : undefined,
    limit: numeric(value['limit']),
    offset: numeric(value['offset']),
    open: numeric(value['open']),
    resolved: numeric(value['resolved']),
  };
  return meta;
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Your session has ended. Sign in again.';
  if (status === 403) return 'Your role is not permitted to do this.';
  if (status === 404) return 'The record no longer exists.';
  if (status === 409) return 'The record changed since this page loaded.';
  if (status >= 500) return 'The service is unavailable.';
  return 'The request was refused.';
}

export async function adminApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<AdminApiResult<T>> {
  try {
    const response = await fetch(path, {
      cache: 'no-store',
      credentials: 'same-origin',
      ...init,
      headers: {
        ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...init.headers,
      },
    });
    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      const envelope = isRecord(payload) ? (payload as ErrorEnvelope) : {};
      return {
        ok: false,
        status: response.status,
        message: envelope.error?.message ?? envelope.message ?? defaultMessage(response.status),
      };
    }
    if (isRecord(payload) && 'data' in payload) {
      return {
        ok: true,
        data: payload['data'] as T,
        meta: readMeta(payload['meta']),
      };
    }
    return { ok: true, data: payload as T, meta: null };
  } catch {
    return { ok: false, status: 0, message: 'The service is unreachable.' };
  }
}

/**
 * The same transport under the name the vendor screens read. One client, not
 * two: the envelope, the refusal message and the unreachable case belong to the
 * console, and splitting them per module would let them drift.
 */
export const consoleApi = adminApi;
