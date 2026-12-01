/**
 * apps/web/src/components/commerce/money.ts
 *
 * The funnel's money presentation, in one place.
 *
 * House rule: a money cell is a tabular number. The currency is named once, by
 * the column header or the panel heading, and never printed again inside a
 * cell. `Money` (design-system) still prints a fully formatted currency for the
 * surfaces that show a single amount with no column to head; these helpers
 * exist for the rows and totals where repeating the currency in every cell is
 * noise.
 *
 * Two sources of value, kept apart on purpose:
 *
 *   amountCell     a value already denominated in the cell's currency: an order
 *                  ledger string ("1234.50") or a quote total.
 *   convertedCell  a USD amount the storefront converts for display, using the
 *                  same rate table and the same rounding as `formatCurrencyAmount`,
 *                  so the cell and the formatted price can never disagree.
 *
 * Server-compatible and deterministic (explicit locale).
 */
import { CURRENCY_CONFIG, type CurrencyCode } from '@/lib/mgh/storefront-data';

const CELL = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * A grouped, two-decimal number for a cell. A value that cannot be read returns
 * an em dash rather than an invented zero.
 */
export function amountCell(amount: number | string): string {
  const value = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(value)) return '—';
  return CELL.format(value);
}

/** A USD amount in the customer's display currency, as a cell number. */
export function convertedCell(amountUsd: number, currency: string): string {
  const config = CURRENCY_CONFIG[currency as CurrencyCode] ?? CURRENCY_CONFIG.USD;
  const converted = Math.round(amountUsd * config.rate);
  return CELL.format(converted);
}
