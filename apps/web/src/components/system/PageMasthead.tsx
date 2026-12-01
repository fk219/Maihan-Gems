/**
 * apps/web/src/components/system/PageMasthead.tsx
 *
 * The one page-opening pattern. Breadcrumb, eyebrow, H1, one-line description,
 * optional action. Every converted route uses it; no page invents its own
 * header.
 *
 * The breadcrumb list is also exported (`PageCrumbs`) for the record hero,
 * which carries the same trail directly above its plate.
 *
 * Server-compatible.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Crumb {
  readonly label: string;
  /** Omitted on the current page. */
  readonly href?: string;
}

export function PageCrumbs({ crumbs }: { crumbs: readonly Crumb[] }): React.JSX.Element {
  return (
    <nav className="mp-crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`}>
              {crumb.href === undefined ? (
                <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
              ) : (
                <Link href={crumb.href}>{crumb.label}</Link>
              )}
              {last ? null : (
                <span className="mp-crumbs__sep" aria-hidden="true">
                  {' / '}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export interface PageMastheadProps {
  readonly crumbs?: readonly Crumb[];
  /** Section name. One per page: this is the page's only eyebrow. */
  readonly eyebrow: string;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  /** A fact row under the header (counts, ranges). Never a marketing claim. */
  readonly meta?: ReactNode;
  readonly id?: string;
}

export function PageMasthead({
  crumbs,
  eyebrow,
  title,
  description,
  action,
  meta,
  id,
}: PageMastheadProps): React.JSX.Element {
  return (
    <header className="mp-masthead">
      {crumbs === undefined ? null : <PageCrumbs crumbs={crumbs} />}

      <div className="mp-masthead__grid">
        <div>
          <p className="mp-eyebrow">{eyebrow}</p>
          <h1 className="mp-h1" id={id}>
            {title}
          </h1>
          {description === undefined ? null : <p className="mp-lede">{description}</p>}
        </div>

        {action === undefined ? null : <div className="mp-masthead__action">{action}</div>}
      </div>

      {meta === undefined ? null : <p className="mp-masthead__meta">{meta}</p>}
    </header>
  );
}
