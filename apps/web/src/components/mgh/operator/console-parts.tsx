/**
 * apps/web/src/components/mgh/operator/console-parts.tsx
 *
 * The three small recipes the four governance screens share. They compose the
 * console's existing classes (`.portal-page-head`, `.portal-notice`, the
 * skeleton bones) and add no visual language of their own.
 *
 * Server-compatible: no state, no effects, no handlers.
 */
import type { ReactNode } from 'react';

import { Skeleton } from '../../design-system/Skeleton.js';

export function ConsoleSectionHead({
  kicker,
  title,
  sub,
  children,
}: {
  readonly kicker: string;
  readonly title: string;
  readonly sub: string;
  readonly children?: ReactNode;
}): React.JSX.Element {
  return (
    <div className="portal-page-head">
      <div>
        <p className="portal-kicker">{kicker}</p>
        <h1 className="portal-page-title">{title}</h1>
        <p className="portal-page-sub">{sub}</p>
      </div>
      {children === undefined ? null : <div className="portal-card__actions">{children}</div>}
    </div>
  );
}

export type NoticeTone = 'good' | 'error' | 'info';

/**
 * One Notice. Success and information are `role="status"`; a failure is
 * `role="alert"`, because the operator has to know the decision did not land.
 */
export function ConsoleNotice({
  tone,
  children,
}: {
  readonly tone: NoticeTone;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <p
      className={tone === 'good' ? 'portal-notice portal-notice--good' : 'portal-notice'}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}

/**
 * The section-level loading state: the same bones as `ConsoleSkeleton`, inside
 * the frame the screen already renders. It reserves the head, three figures and
 * the row height, so the resolved table lands on the box that was there.
 */
export function ConsoleSectionSkeleton({
  label,
  rows = 6,
}: {
  readonly label: string;
  readonly rows?: number;
}): React.JSX.Element {
  return (
    <div className="console-section-skeleton" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      <div className="portal-skeleton__head">
        <Skeleton width="96px" height="10px" variant="text" />
        <Skeleton width="min(320px, 70vw)" height="30px" variant="text" />
        <Skeleton width="min(440px, 82vw)" height="14px" variant="text" />
      </div>
      <div className="portal-skeleton__stats">
        {Array.from({ length: 3 }, (_, index) => (
          <div className="portal-card portal-stat" key={index}>
            <Skeleton width="46%" height="10px" variant="text" />
            <Skeleton width="62%" height="22px" variant="text" />
          </div>
        ))}
      </div>
      <div className="portal-skeleton__table">
        {Array.from({ length: rows }, (_, index) => (
          <div className="portal-skeleton__row" key={index}>
            <Skeleton width="84%" height="12px" variant="text" />
            <Skeleton width="64%" height="12px" variant="text" />
            <Skeleton width="52%" height="12px" variant="text" />
            <Skeleton width="44%" height="12px" variant="text" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One definition row in a detail pane: label above value, wrapping anywhere. */
export function ConsoleFact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <div className="console-fact">
      <p className="portal-label">{label}</p>
      <div className="console-fact__value">{children}</div>
    </div>
  );
}

/**
 * A source URL is rendered as a link only when it is http(s); anything else is
 * shown as text. These strings come from the migration archive, not from here,
 * so the guard is on the value rather than on the caller.
 */
export function ConsoleSourceLink({
  href,
  label = 'Source',
}: {
  readonly href: string | null;
  readonly label?: string;
}): React.JSX.Element {
  if (href === null || href.trim().length === 0) {
    return <span className="dim">No source recorded</span>;
  }
  const safe = /^https?:\/\//i.test(href.trim());
  return safe ? (
    <a className="console-link" href={href} target="_blank" rel="noreferrer noopener">
      {label}
    </a>
  ) : (
    <span className="console-value">{href}</span>
  );
}
