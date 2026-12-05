'use client';

/**
 * apps/web/src/components/mgh/operator/screens/VendorStatementScreen.tsx
 *
 * The vendor ledger as a running statement: every entry, its signed amount and
 * the balance after it, plus the window's three figures.
 *
 * Endpoint:
 *   GET /api/v1/vendor/statement?from=&to=
 *
 * The repository returns the vendor's whole ledger when no range is sent, in
 * ledger order with `running_balance` cumulative over every earlier entry. The
 * screen asks for no range, so "this window" means "everything recorded".
 *
 * Summary arithmetic is stated on the card rather than implied:
 *   - Total earned is the sum of SALE entries;
 *   - Total paid is the sum of PAYOUT entries, shown as a debit (a payout is a
 *     negative movement in the ledger);
 *   - Balance is the closing `running_balance` the API returned;
 *   - Net movement is the API's own `meta.total`, every entry type included.
 * A card prints an em dash when the ledger holds no entry of that kind: no
 * payout is ever manufactured to fill the block.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { EmptyState } from '../../../system/EmptyState.js';
import { consoleApi } from '../admin-api.js';
import { ConsoleNotice, ConsoleSectionHead, ConsoleSectionSkeleton } from '../console-parts.js';
import { dateOf, decimal, money } from '../vendor-format.js';

interface VendorStatementEntry {
  readonly id: string;
  readonly order_id: string | null;
  readonly entry_type: string;
  readonly amount: string;
  readonly currency: string;
  readonly reference: string | null;
  readonly created_at: string;
  readonly running_balance: string;
}

const ENTRY_LABELS: Record<string, string> = {
  SALE: 'Sale',
  COMMISSION: 'Commission',
  REFUND: 'Refund',
  PAYOUT: 'Payout',
  ADJUSTMENT: 'Adjustment',
};

const ENTRY_TONES: Record<string, string> = {
  SALE: 'portal-badge portal-badge--active',
  COMMISSION: 'portal-badge portal-badge--pending',
  REFUND: 'portal-badge portal-badge--rejected',
  PAYOUT: 'portal-badge portal-badge--sold',
  ADJUSTMENT: 'portal-badge portal-badge--draft',
};

const entryLabel = (entryType: string): string =>
  ENTRY_LABELS[entryType] ?? entryType.replaceAll('_', ' ').toLowerCase();

const entryTone = (entryType: string): string => ENTRY_TONES[entryType] ?? 'portal-badge portal-badge--draft';

const sumOf = (entries: readonly VendorStatementEntry[], entryType: string): number =>
  entries
    .filter((entry) => entry.entry_type === entryType)
    .reduce((total, entry) => total + (decimal(entry.amount) ?? 0), 0);

const countOf = (entries: readonly VendorStatementEntry[], entryType: string): number =>
  entries.filter((entry) => entry.entry_type === entryType).length;

export function VendorStatementScreen(): React.JSX.Element {
  const [entries, setEntries] = useState<readonly VendorStatementEntry[]>([]);
  const [periodTotal, setPeriodTotal] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    const result = await consoleApi<VendorStatementEntry[]>('/api/v1/vendor/statement');
    if (result.ok) {
      setEntries(result.data);
      setPeriodTotal(result.meta?.totalText ?? null);
    } else {
      setEntries([]);
      setPeriodTotal(null);
      setError(result.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const currencies = useMemo(
    () => [...new Set(entries.map((entry) => entry.currency))].sort(),
    [entries],
  );
  const singleCurrency = currencies.length <= 1 ? (currencies[0] ?? null) : null;

  const earned = singleCurrency === null ? null : sumOf(entries, 'SALE');
  const earnedCount = singleCurrency === null ? 0 : countOf(entries, 'SALE');
  const paid = singleCurrency === null ? null : sumOf(entries, 'PAYOUT');
  const paidCount = singleCurrency === null ? 0 : countOf(entries, 'PAYOUT');
  const closing = entries.at(-1)?.running_balance ?? null;
  const closingValue = decimal(closing);
  const periodValue = decimal(periodTotal);

  // An empty entry type prints an em dash, never a zero that could be read as
  // "a payout of nothing happened". `format` only ever formats a real number.
  const earnedDisplay = earnedCount === 0 ? null : earned;
  const paidDisplay = paidCount === 0 || paid === null ? null : Math.abs(paid);

  const format = (value: number | null): string =>
    value === null || singleCurrency === null ? '—' : money(value, singleCurrency);

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Settlement"
        title="Statement"
        sub="Every ledger entry in order, its signed amount and the balance after it."
      >
        <button
          type="button"
          className="portal-btn portal-btn--ghost portal-btn--sm"
          disabled={loading}
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Refresh
        </button>
      </ConsoleSectionHead>

      {loading ? <ConsoleSectionSkeleton label="Loading your statement" /> : null}

      {!loading && error !== null ? (
        <EmptyState
          title={
            error.toLowerCase().includes('not permitted')
              ? 'Not permitted for your role'
              : 'The statement could not be read'
          }
          action={
            <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void load()}>
              Try again
            </button>
          }
        >
          <p>{error}</p>
        </EmptyState>
      ) : null}

      {!loading && error === null && entries.length === 0 ? (
        <EmptyState title="No ledger entries yet">
          <p>
            An entry is written when the house records a sale, commission, refund, adjustment or payout
            against your account. Nothing has been recorded yet.
          </p>
        </EmptyState>
      ) : null}

      {!loading && error === null && entries.length > 0 ? (
        <>
          {currencies.length > 1 ? (
            <ConsoleNotice tone="info">
              This ledger holds more than one currency ({currencies.join(', ')}). Amounts are shown per
              row; the summary is not combined across currencies.
            </ConsoleNotice>
          ) : null}

          {singleCurrency === null ? null : (
            <div className="portal-grid--stats">
              <div className="portal-card portal-stat">
                <span className="portal-stat__label">Total earned</span>
                <span className="portal-stat__value">{format(earnedDisplay)}</span>
                <span className="portal-stat__meta">
                  {earnedCount === 0
                    ? 'No sale entry recorded'
                    : `Sum of ${earnedCount} sale ${earnedCount === 1 ? 'entry' : 'entries'}`}
                </span>
              </div>
              <div className="portal-card portal-stat">
                <span className="portal-stat__label">Total paid</span>
                <span className="portal-stat__value">{format(paidDisplay)}</span>
                <span className="portal-stat__meta">
                  {paidCount === 0
                    ? 'No payout recorded'
                    : `Sum of ${paidCount} payout ${paidCount === 1 ? 'entry' : 'entries'}, shown as a debit`}
                </span>
              </div>
              <div className="portal-card portal-stat">
                <span className="portal-stat__label">Balance</span>
                <span className="portal-stat__value">{format(closingValue)}</span>
                <span className="portal-stat__meta">Closing balance across the whole ledger</span>
              </div>
              <div className="portal-card portal-stat">
                <span className="portal-stat__label">Net movement</span>
                <span className="portal-stat__value">
                  {periodValue === null ? '—' : money(periodValue, singleCurrency)}
                </span>
                <span className="portal-stat__meta">Every entry type, as the API reported it</span>
              </div>
            </div>
          )}

          <div className="portal-card portal-table-wrap" role="region" aria-label="Your ledger statement" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">
                Your ledger statement, {entries.length} entries, oldest first
              </caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Date</th>
                  <th scope="col">Entry</th>
                  <th scope="col" className="num">Amount</th>
                  <th scope="col" className="num">Balance</th>
                  <th scope="col">Reference</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const amount = decimal(entry.amount);
                  const balance = decimal(entry.running_balance);
                  const stored = entry.reference?.trim() ?? '';
                  const reference =
                    stored.length > 0
                      ? stored
                      : entry.order_id === null
                        ? null
                        : `Order ${entry.order_id.slice(0, 8)}`;
                  return (
                    <tr key={entry.id}>
                      <td data-sticky>{dateOf(entry.created_at)}</td>
                      <td>
                        <span className={entryTone(entry.entry_type)}>{entryLabel(entry.entry_type)}</span>
                      </td>
                      <td className="num strong">{amount === null ? 'Not recorded' : money(amount, entry.currency)}</td>
                      <td className="num">
                        {balance === null ? 'Not recorded' : money(balance, entry.currency)}
                      </td>
                      <td>
                        <span className="mono">{reference ?? '—'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="portal-card__sub">
            Oldest first. The balance column includes every earlier entry, so the last row is the
            account balance as recorded. Payouts are arranged by the house; this screen reports the
            ledger and never initiates one.
          </p>
        </>
      ) : null}
    </div>
  );
}
