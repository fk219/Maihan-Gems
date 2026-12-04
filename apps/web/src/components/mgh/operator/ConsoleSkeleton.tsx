/**
 * apps/web/src/components/mgh/operator/ConsoleSkeleton.tsx
 *
 * The console's loading shell. It reserves the real chrome — the navy rail,
 * the capsule header, the section head, the KPI row and the table's row height
 * — so the resolved screen lands on the box that was already there.
 *
 * The bones are Skullet's, through the design-system `Skeleton` primitive
 * (ADR-031). The wrapper owns `aria-busy` and the one announcement; the bones
 * themselves are decorative.
 *
 * Server-compatible: no state, no effects, no data.
 */
import { Skeleton } from '../../design-system/Skeleton.js';

export interface ConsoleSkeletonProps {
  /** The word under the mark: Operations, Partners. */
  readonly eyebrow: string;
  /** How many destinations the rail reserves. */
  readonly items?: number;
  /** The screen's name, announced once. */
  readonly label: string;
}

export function ConsoleSkeleton({
  eyebrow,
  items = 8,
  label,
}: ConsoleSkeletonProps): React.JSX.Element {
  return (
    <div className="portal-shell portal-skeleton" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">{label}</span>

      <aside className="portal-sidebar" aria-hidden="true">
        <div className="portal-brand">
          <span className="portal-brand__logo">
            <span className="portal-brand__mark" />
            <span className="portal-brand__text">
              <Skeleton width="108px" height="16px" variant="text" />
              <span className="portal-brand__eyebrow">{eyebrow}</span>
            </span>
          </span>
        </div>
        <div className="portal-nav">
          <div className="portal-skeleton__nav">
            {Array.from({ length: items }, (_, index) => (
              <Skeleton key={index} width={index % 4 === 0 ? '86%' : '72%'} height="44px" variant="block" />
            ))}
          </div>
        </div>
      </aside>

      <main className="portal-main">
        <div className="portal-top">
          <Skeleton width="132px" height="12px" variant="text" />
          <Skeleton width="min(320px, 46vw)" height="40px" variant="block" />
          <Skeleton width="154px" height="36px" variant="block" />
        </div>

        <div className="portal-section">
          <div className="portal-skeleton__head">
            <Skeleton width="96px" height="10px" variant="text" />
            <Skeleton width="min(320px, 70vw)" height="30px" variant="text" />
            <Skeleton width="min(420px, 80vw)" height="14px" variant="text" />
          </div>

          <div className="portal-skeleton__stats">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="portal-card portal-stat" key={index}>
                <Skeleton width="42%" height="10px" variant="text" />
                <Skeleton width="64%" height="22px" variant="text" />
              </div>
            ))}
          </div>

          <div className="portal-skeleton__table">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="portal-skeleton__row" key={index}>
                <Skeleton width="84%" height="12px" variant="text" />
                <Skeleton width="64%" height="12px" variant="text" />
                <Skeleton width="52%" height="12px" variant="text" />
                <Skeleton width="44%" height="12px" variant="text" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
