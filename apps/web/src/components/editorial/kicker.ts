/**
 * apps/web/src/components/editorial/kicker.ts
 *
 * A content record's kicker is written as "Section · Detail". The eyebrow
 * takes the section; the masthead fact row takes the detail. Splitting it
 * keeps one eyebrow on the page without dropping the record's own words.
 *
 * Server-compatible.
 */
export interface SplitKicker {
  readonly eyebrow: string;
  readonly detail: string | null;
}

export function splitKicker(kicker: string): SplitKicker {
  const parts = kicker
    .split('·')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  const [head, ...rest] = parts;
  if (head === undefined) return { eyebrow: kicker.trim(), detail: null };

  return { eyebrow: head, detail: rest.length === 0 ? null : rest.join(' · ') };
}
