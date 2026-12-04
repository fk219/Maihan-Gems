/**
 * apps/web/src/components/system/EditorialShell.tsx
 *
 * The one frame for the editorial and trust surfaces: the page theme's
 * `PageShell` plus the one `PageMasthead`, with an optional reading column.
 *
 * Three measures, one contract:
 *   prose   68ch. The reading column for an article, a policy or a house page.
 *   narrow  50ch. One control surface, nothing else (unsubscribe).
 *   wide    the full plate. An index of records, a marketing composition.
 *
 * A page never sets its own width, its own padding or its own prose styles:
 * it chooses a measure, drops its blocks in, and optionally hands the shell a
 * companion column (`aside`) and a closing block (`after`) that stays outside
 * the reading measure so the page never ends on a dead column.
 *
 * Server-compatible: no client state, no client-only imports.
 */
import type { ReactNode } from 'react';

import { PageMasthead, type Crumb } from './PageMasthead.js';
import { PageShell } from './PageShell.js';

export type EditorialMeasure = 'prose' | 'narrow' | 'wide';

export interface EditorialShellProps {
  readonly children: ReactNode;
  readonly crumbs?: readonly Crumb[];
  /** Section name. One per page: this is the page's only eyebrow. */
  readonly eyebrow: string;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  /** A fact row under the header (dates, counts). Never a marketing claim. */
  readonly meta?: ReactNode;
  /** Default `prose`: the 68ch reading column. */
  readonly measure?: EditorialMeasure;
  /**
   * A companion column beside the reading column from 1024: the contact form,
   * the house address. It is never hidden on a phone; it follows in order.
   */
  readonly aside?: ReactNode;
  /** A closing block below the reading measure (next reading, related pages). */
  readonly after?: ReactNode;
}

const MEASURE_CLASS: Record<EditorialMeasure, string> = {
  prose: 'mp-editorial--prose',
  narrow: 'mp-editorial--narrow',
  wide: 'mp-editorial--wide',
};

export function EditorialShell({
  children,
  crumbs,
  eyebrow,
  title,
  description,
  action,
  meta,
  measure = 'prose',
  aside,
  after,
}: EditorialShellProps): React.JSX.Element {
  const rootClass = ['mp-editorial', MEASURE_CLASS[measure], aside === undefined ? '' : 'mp-editorial--split']
    .filter(Boolean)
    .join(' ');

  return (
    <PageShell>
      <PageMasthead
        crumbs={crumbs}
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={action}
        meta={meta}
      />

      <div className={rootClass}>
        <div className="mp-editorial__column">{children}</div>
        {aside === undefined ? null : <div className="mp-editorial__aside">{aside}</div>}
      </div>

      {after === undefined ? null : <div className="mp-editorial__after">{after}</div>}
    </PageShell>
  );
}
