/**
 * apps/web/src/components/system/Notice.tsx
 *
 * Design-system primitive: Notice (ADR-030). The one inline block for a
 * validation message, a failed step or a confirmation that belongs next to the
 * control that produced it.
 *
 * It is a form primitive, not a page state: `ErrorState` replaces a surface
 * that could not load, `Notice` reports the result of an action the visitor
 * just took. The tone never carries the meaning alone: the block is text, the
 * error is announced assertively and the confirmation politely.
 *
 * Styled in styles/maihan-system.css (`.mi-notice`) because the auth doors do
 * not load the storefront page theme. Server-compatible.
 */
import type { ReactNode } from 'react';

export type NoticeTone = 'error' | 'positive';

export interface NoticeProps {
  readonly tone?: NoticeTone;
  readonly children: ReactNode;
  readonly id?: string;
}

export function Notice({ tone = 'error', children, id }: NoticeProps): React.JSX.Element {
  return (
    <p
      className={tone === 'positive' ? 'mi-notice mi-notice--positive' : 'mi-notice'}
      id={id}
      role={tone === 'positive' ? 'status' : 'alert'}
    >
      {children}
    </p>
  );
}
