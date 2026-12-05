'use client';

/**
 * apps/web/src/components/mgh/operator/screens/VendorOrdersScreen.tsx
 *
 * The vendor's allocations inside the partner console. One row is the vendor's
 * share of one order: the order reference, its date, the money as recorded and
 * the allocation state.
 *
 * Endpoint:
 *   GET /api/v1/vendor/orders?limit=&offset=
 *
 * What the API does not return, and therefore what this screen does not claim:
 *   - an item or line count. An allocation row carries no line items, so the
 *     Items column prints "Not recorded" instead of a guess;
 *   - a per-order detail endpoint. There is no drill-down because there is
 *     nothing to drill into.
 *
 * The vendor is resolved from the session by `requireVendor`; this screen never
 * sends a vendor id.
 */
import { useCallback, useEffect, useState } from 'react';

import { EmptyState } from '../../../system/EmptyState.js';
import { consoleApi } from '../admin-api.js';
import { badgeClass, statusLabel } from '../console-labels.js';
import { ConsoleSectionHead, ConsoleSectionSkeleton } from '../console-parts.js';
import { dateOf, decimal, money } from '../vendor-format.js';

const PAGE_SIZE = 50;
const NOT_RECORDED = 'Not recorded';

interface VendorOrderRow {
  readonly allocation_id: string;
  readonly order_id: string;
  readonly order_number: string;
  readonly order_state: string;
  readonly order_currency: string;
  readonly subtotal: string;
  readonly commission: string;
  readonly vendor_payable: string;
  readonly currency: string;
  readonly allocation_state: string;
  readonly allocated_at: string;
  readonly placed_at: string | null;
  readonly order_created_at: string;
}

export function VendorOrdersScreen(): React.JSX.Element {
  const [rows, setRows] = useState<readonly VendorOrderRow[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextOffset: number): Promise<void> => {
    setLoading(true);
    setError(null);
    const result = await consoleApi<VendorOrderRow[]>(
      `/api/v1/vendor/orders?limit=${PAGE_SIZE}&offset=${nextOffset}`,
    );
    if (result.ok) {
      setRows(result.data);
      setTotal(result.meta?.total ?? null);
    } else {
      setRows([]);
      setTotal(null);
      setError(result.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(offset);
  }, [load, offset]);

  const shownFrom = rows.length === 0 ? 0 : offset + 1;
  const shownTo = offset + rows.length;
  const hasPrevious = offset > 0;
  const hasNext = total !== null && shownTo < total;

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Settlement"
        title="Orders"
        sub="Your share of every order through the house, with commission and payable as recorded."
      >
        <span className="portal-badge portal-badge--active">
          {total === null
            ? `${rows.length} on this page`
            : `${total} allocation${total === 1 ? '' : 's'}`}
        </span>
      </ConsoleSectionHead>

      {loading ? <ConsoleSectionSkeleton label="Loading your orders" /> : null}

      {!loading && error !== null ? (
        <EmptyState
          title={
            error.toLowerCase().includes('not permitted') ? 'Not permitted for your role' : 'The order list could not be read'
          }
          action={
            <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void load(offset)}>
              Try again
            </button>
          }
        >
          <p>{error}</p>
        </EmptyState>
      ) : null}

      {!loading && error === null && rows.length === 0 ? (
        <EmptyState title="No orders yet">
          <p>
            An allocation appears here when the house releases an order containing your pieces. Nothing
            is recorded against your account yet.
          </p>
        </EmptyState>
      ) : null}

      {!loading && error === null && rows.length > 0 ? (
        <>
          <div className="portal-card portal-table-wrap" role="region" aria-label="Your order allocations" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">
                Your order allocations, newest order first, {shownFrom} to {shownTo}
                {total === null ? '' : ` of ${total}`}
              </caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Order</th>
                  <th scope="col">Date</th>
                  <th scope="col">Items</th>
                  <th scope="col" className="num">Subtotal</th>
                  <th scope="col" className="num">Commission</th>
                  <th scope="col" className="num">Payable</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const subtotal = decimal(row.subtotal);
                  const commission = decimal(row.commission);
                  const payable = decimal(row.vendor_payable);
                  const placed = row.placed_at !== null;
                  return (
                    <tr key={row.allocation_id}>
                      <td data-sticky>
                        <span className="strong">{row.order_number}</span>
                        <span className="dim">Allocation {row.allocation_id.slice(0, 8)}</span>
                      </td>
                      <td>
                        {dateOf(placed ? row.placed_at : row.order_created_at)}
                        <span className="dim">{placed ? 'Placed' : 'Created'}</span>
                      </td>
                      <td>
                        <span className="dim">{NOT_RECORDED}</span>
                      </td>
                      <td className="num">{subtotal === null ? NOT_RECORDED : money(subtotal, row.currency)}</td>
                      <td className="num">
                        {commission === null ? NOT_RECORDED : money(commission, row.currency)}
                      </td>
                      <td className="num strong">
                        {payable === null ? NOT_RECORDED : money(payable, row.currency)}
                      </td>
                      <td>
                        <span className={badgeClass(row.allocation_state)}>
                          {statusLabel(row.allocation_state)}
                        </span>
                        <span className="dim">Order {statusLabel(row.order_state)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="portal-card__sub">
            Each row is your allocation against one order. An allocation records money and state, not
            line items, so the item count reads Not recorded; there is no per-allocation detail view.
          </p>

          <div className="portal-inline">
            <button
              type="button"
              className="portal-btn portal-btn--ghost portal-btn--sm"
              disabled={!hasPrevious || loading}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </button>
            <button
              type="button"
              className="portal-btn portal-btn--ghost portal-btn--sm"
              disabled={!hasNext || loading}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </button>
            <span className="portal-card__sub">
              {shownFrom}–{shownTo}
              {total === null ? '' : ` of ${total}`}
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
