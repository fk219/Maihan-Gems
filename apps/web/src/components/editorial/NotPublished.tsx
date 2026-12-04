/**
 * apps/web/src/components/editorial/NotPublished.tsx
 *
 * The honest empty state for an editorial leaf whose address carries no
 * content record. The page's H1 states the status ("Not yet published."); this
 * block states what is missing at this address and offers the way back to the
 * pages that do exist. It never renders a placeholder article, an invented
 * date or a sample paragraph.
 *
 * Server-compatible.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

import { EmptyState } from '@/components/system/EmptyState';

export interface NotPublishedProps {
  /** The specific statement: "No policy at this address." */
  readonly title: string;
  readonly parentHref: string;
  readonly parentLabel: string;
  readonly children?: ReactNode;
}

export function NotPublished({
  title,
  parentHref,
  parentLabel,
  children,
}: NotPublishedProps): React.JSX.Element {
  return (
    <EmptyState
      title={title}
      action={
        <Link className="mp-action" href={parentHref}>
          {parentLabel}
        </Link>
      }
    >
      {children ?? (
        <p>Nothing has been published under this address, and nothing was written to fill the gap.</p>
      )}
    </EmptyState>
  );
}
