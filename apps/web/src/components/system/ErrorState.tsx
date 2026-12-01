/**
 * apps/web/src/components/system/ErrorState.tsx
 *
 * The one error state for the storefront page theme. Announces the failure
 * (`role="alert"`), says what failed in plain words, never prints a stack
 * trace, and always carries a real recovery action passed by the route.
 *
 * Server-compatible.
 */
import type { ReactNode } from 'react';

export interface ErrorStateProps {
  readonly title: string;
  readonly children?: ReactNode;
  readonly recovery: ReactNode;
  readonly id?: string;
}

export function ErrorState({ title, children, recovery, id }: ErrorStateProps): React.JSX.Element {
  return (
    <section className="mp-state mp-state--error" role="alert" id={id}>
      <h2 className="mp-state__title">{title}</h2>
      {children === undefined ? null : <div className="mp-state__body">{children}</div>}
      <div className="mp-state__recovery">{recovery}</div>
    </section>
  );
}
