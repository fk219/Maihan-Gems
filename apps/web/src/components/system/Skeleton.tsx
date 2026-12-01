/**
 * apps/web/src/components/system/Skeleton.tsx
 *
 * The one loading surface for the storefront page theme. The bone is still
 * Skullet's (`components/design-system/Skeleton`), so the shimmer, the fill and
 * the reduced-motion stop are owned by the package. What this adds is the card
 * frame every converted route reserves: the same 20 px tray, the same 4:5
 * media, the same three text lines, so the loaded card lands on the reserved
 * box instead of shifting it.
 *
 * `aria-busy` lives on the wrapper; the bones themselves are decorative.
 *
 * Server-compatible.
 */
import { Skeleton } from '../design-system/Skeleton.js';

export interface CardSkeletonGridProps {
  readonly count?: number;
  /** `rail` reserves the phone snap rail; `grid` reserves 1 / 2 / 3 columns. */
  readonly layout?: 'grid' | 'rail';
}

export function CardSkeleton({ label }: { label: string }): React.JSX.Element {
  return (
    <div className="mp-card mp-card--skeleton">
      <span className="visually-hidden">{label}</span>
      <div className="mp-card__link" aria-hidden="true">
        <div className="mp-card__media mp-card__media--skeleton">
          <Skeleton width="100%" height="100%" variant="card" />
        </div>
        <div className="mp-card__body">
          <Skeleton width="38%" height="10px" variant="text" />
          <Skeleton width="78%" height="16px" variant="text" />
          <Skeleton width="62%" height="12px" variant="text" />
          <div className="mp-card__foot">
            <Skeleton width="42%" height="14px" variant="text" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CardSkeletonGrid({
  count = 6,
  layout = 'grid',
}: CardSkeletonGridProps): React.JSX.Element {
  const items = Array.from({ length: count }, (_, index) => index);
  const listClass = layout === 'rail' ? 'mp-rail' : 'mp-grid';

  return (
    <div aria-busy="true" aria-live="polite">
      <ul className={listClass} role="list">
        {items.map((index) => (
          <li key={index}>
            <CardSkeleton label="Loading record" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The route-level loading frame: the same shell, the same masthead box and the
 * same card grid the resolved page will paint. Content swaps, nothing moves.
 */
export function PageSkeleton({ count = 6 }: { count?: number }): React.JSX.Element {
  return (
    <div className="mp-page">
      <div className="mp-shell">
        <div className="mp-plate">
          <div className="mp-flow" aria-busy="true" aria-live="polite">
            <span className="visually-hidden">Loading records</span>
            <div className="mp-masthead">
              <Skeleton width="180px" height="12px" variant="text" />
              <div className="mp-masthead__grid">
                <div className="mp-skeleton-stack">
                  <Skeleton width="140px" height="11px" variant="text" />
                  <Skeleton width="min(420px, 72vw)" height="40px" variant="text" />
                  <Skeleton width="min(520px, 84vw)" height="16px" variant="text" />
                </div>
              </div>
            </div>
            <CardSkeletonGrid count={count} />
          </div>
        </div>
      </div>
    </div>
  );
}
