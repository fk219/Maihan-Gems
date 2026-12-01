/**
 * apps/web/src/components/system/OrderBones.tsx
 *
 * The commerce row's reserved box, drawn with theme bones and **no imports**.
 *
 * It exists as its own module because `Skeleton.tsx` imports Skullet. A client
 * island that is still reading its bag needs the same reserved row without
 * pulling the skeleton package into the route's client chunk; this module is
 * pure markup, so the island pays nothing for it and the box it reserves is the
 * one the loaded line lands on.
 *
 * The route-level skeletons (`Skeleton.tsx`) compose the same row frame with
 * Skullet's shimmer. The geometry is identical; only the fill differs.
 *
 * Server-compatible and client-safe.
 */
import type { CSSProperties } from 'react';

const bone = (width: string, height: string): CSSProperties => ({ width, height });

/** One line, in its reserved tray. Decorative: the wrapper announces. */
export function OrderLineBone(): React.JSX.Element {
  return (
    <li className="mp-line" aria-hidden="true">
      <span className="mp-line__media" />
      <div className="mp-line__body">
        <span className="mp-bone" style={bone('34%', '10px')} />
        <span className="mp-bone" style={bone('76%', '16px')} />
        <span className="mp-bone" style={bone('52%', '12px')} />
      </div>
      <div className="mp-line__qty">
        <span className="mp-bone" style={bone('28px', '12px')} />
      </div>
      <div className="mp-line__amount">
        <span className="mp-bone" style={bone('72px', '14px')} />
      </div>
    </li>
  );
}

/**
 * The list box only, for a client island that is still reading its data.
 * `label` is the one announcement; every bone is decorative.
 */
export function OrderRowsPending({
  label,
  count = 3,
}: {
  readonly label: string;
  readonly count?: number;
}): React.JSX.Element {
  return (
    <div className="mp-line-list" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      <ul role="list">
        {Array.from({ length: count }, (_, index) => (
          <OrderLineBone key={index} />
        ))}
      </ul>
    </div>
  );
}
