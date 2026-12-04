/**
 * apps/web/src/components/editorial/format.ts
 *
 * Dates on an editorial surface. The record stores a calendar date
 * (`YYYY-MM-DD`); it is formatted from its parts, never through a Date
 * object, so a server in any timezone prints the day the record carries.
 *
 * Server-compatible.
 */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function formatPublishedDate(iso: string): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part));
  if (year === undefined || month === undefined || day === undefined) return iso;
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return iso;

  const name = MONTHS[month - 1];
  if (name === undefined) return iso;

  return `${day} ${name} ${year}`;
}
