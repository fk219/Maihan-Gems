/**
 * apps/web/src/components/mgh/operator/vendor-format.ts
 *
 * The two vendor settlement screens render money that the database stores as
 * NUMERIC decimal strings. One formatter serves both so a statement's cents and
 * an allocation's payable cannot drift apart.
 *
 * A ledger amount is never rounded for display: the console's older summary
 * cards show whole currency, which is right for an approximate tile and wrong
 * for a balance. `money` here keeps two fraction digits.
 *
 * No value is invented: an absent or unparseable string returns null, and the
 * caller prints "Not recorded".
 */

const CURRENCY = /^[A-Z]{3}$/;

/** `Intl` throws on an unknown currency code, so the code is checked first. */
export const currencyCode = (value: string | null | undefined): string =>
  value !== null && value !== undefined && CURRENCY.test(value) ? value : 'USD';

export const decimal = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value.trim().length === 0) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const money = (value: number, currency: string | null | undefined): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode(currency),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

/** A date the reader can compare across rows; the raw instant stays in the API. */
export const dateOf = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value.trim().length === 0) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
