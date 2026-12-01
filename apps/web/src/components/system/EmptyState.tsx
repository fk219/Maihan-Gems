/**
 * apps/web/src/components/system/EmptyState.tsx
 *
 * The one empty state for the storefront page theme. Every converted route
 * uses this; none writes its own. Plain title, one honest sentence, one next
 * action. Never a bare spinner and never a fabricated count.
 *
 * Server-compatible.
 */
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  readonly title: string;
  readonly children?: ReactNode;
  readonly action?: ReactNode;
  readonly id?: string;
}

export function EmptyState({ title, children, action, id }: EmptyStateProps): React.JSX.Element {
  return (
    <section className="mp-state" aria-live="polite" id={id}>
      <h2 className="mp-state__title">{title}</h2>
      {children === undefined ? null : <div className="mp-state__body">{children}</div>}
      {action === undefined ? null : <div className="mp-state__action">{action}</div>}
    </section>
  );
}
