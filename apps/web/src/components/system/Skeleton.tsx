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
import { OrderLineBone } from './OrderBones.js';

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

/* ── the commerce frame ─────────────────────────────────────────────────────
   The cart, the checkout stages and the receipt reserve the row frame and the
   summary panel they will paint, so the resolved content lands on the box that
   was already there. The row bones come from `OrderBones` (pure markup, so a
   client island can reserve the same box without this module); the masthead and
   summary bones are Skullet's, like every other route skeleton. */

/** The summary panel's reserved box. */
export function SummarySkeleton(): React.JSX.Element {
  return (
    <div className="mp-summary" aria-hidden="true">
      <Skeleton width="46%" height="18px" variant="text" />
      <Skeleton width="64%" height="11px" variant="text" />
      <div className="mp-skeleton-stack">
        <Skeleton width="100%" height="14px" variant="text" />
        <Skeleton width="100%" height="14px" variant="text" />
        <Skeleton width="100%" height="18px" variant="text" />
      </div>
      <Skeleton width="100%" height="44px" variant="block" />
    </div>
  );
}

/** The step frame inside a converted checkout page (the page paints its own masthead). */
export function FunnelSkeleton({
  label = 'Loading checkout',
  count = 3,
  stepper = true,
  masthead = false,
}: {
  readonly label?: string;
  readonly count?: number;
  /** Reserve the progress stepper (the checkout stages). */
  readonly stepper?: boolean;
  /** Reserve the masthead box (a route-level fallback that replaces the page). */
  readonly masthead?: boolean;
}): React.JSX.Element {
  return (
    <div className="mp-funnel" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {masthead ? (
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
      ) : null}
      {stepper ? (
        <div className="mp-progress" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div className="mp-progress__item" key={index}>
              <span className="mp-progress__mark" />
              <span className="mp-progress__rail" />
              <span className="mp-progress__label">
                <Skeleton width="70%" height="12px" variant="text" />
              </span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="mp-columns">
        <div className="mp-line-list">
          <ul role="list">
            {Array.from({ length: count }, (_, index) => (
              <OrderLineBone key={index} />
            ))}
          </ul>
        </div>
        <SummarySkeleton />
      </div>
    </div>
  );
}

/** The route-level cart / receipt frame: shell, masthead box, rows, summary. */
export function OrderSkeleton({
  label = 'Loading your order',
  count = 3,
}: {
  readonly label?: string;
  readonly count?: number;
}): React.JSX.Element {
  return (
    <div className="mp-page">
      <div className="mp-shell">
        <div className="mp-plate">
          <div className="mp-flow" aria-busy="true" aria-live="polite">
            <span className="visually-hidden">{label}</span>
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
            <div className="mp-columns">
              <div className="mp-line-list">
                <ul role="list">
                  {Array.from({ length: count }, (_, index) => (
                    <OrderLineBone key={index} />
                  ))}
                </ul>
              </div>
              <SummarySkeleton />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
