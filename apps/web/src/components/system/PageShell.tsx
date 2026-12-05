/**
 * apps/web/src/components/system/PageShell.tsx
 *
 * The one page frame every converted storefront route sits in.
 *
 * Paper stage, 1280 max width, 20 / 32 / 48 gutters, one 28 px content plate,
 * one block rhythm (48 / 64 / 96). The storefront template already provides
 * the `<main id="main-content">` landmark, so the shell stays a plain block
 * and never nests a second landmark.
 *
 * Server-compatible: no client state, no client-only imports.
 */
import type { ReactNode } from 'react';

export interface PageShellProps {
  readonly children: ReactNode;
  /** Escape hatch for a route that needs the plate to bleed (rare). */
  readonly className?: string;
  /** Turn the automatic block rhythm off when a route composes its own. */
  readonly flow?: boolean;
  readonly id?: string;
  /**
   * The storefront header is `position: absolute` on `/`, `/varieties`,
   * `/jewellery`, `/settings` and `/design-your-own` (it is untouched). A page
   * on one of those routes passes this to reserve the header's own height and
   * to give its white chrome a dark ground to sit on.
   */
  readonly overlayHeader?: boolean;
  /**
   * The v24 editorial frame: flat paper, a 1200 text column and a grid that
   * lets a band reach both edges without a 100vw width. See
   * styles/editorial-v24.css and docs/REFERENCE_TIFFANY.md.
   */
  readonly editorial?: boolean;
}

export function PageShell({
  children,
  className,
  flow = true,
  id,
  overlayHeader = false,
  editorial = false,
}: PageShellProps): React.JSX.Element {
  const classes = [
    'mp-page',
    editorial ? 'mp-page--ed' : '',
    overlayHeader ? 'mp-page--overlay' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes}>
      {overlayHeader ? <div className="mp-header-stage" aria-hidden="true" /> : null}
      <div className="mp-shell">
        <div className="mp-plate" id={id}>
          <div className={flow ? 'mp-flow' : undefined}>{children}</div>
        </div>
      </div>
    </div>
  );
}
