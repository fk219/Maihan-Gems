/**
 * apps/web/src/components/system/Prose.tsx
 *
 * The one article style. A page supplies semantic children (h2, h3, p, ul,
 * ol, blockquote, a) and this wrapper supplies the measure, the rhythm, the
 * first-paragraph treatment and the type scale. No page writes prose CSS.
 *
 * `lead` is the opening paragraph: one step larger than the body, so an
 * article starts with a sentence rather than with a heading.
 *
 * Server-compatible.
 */
import type { ReactNode } from 'react';

export interface ProseProps {
  readonly children?: ReactNode;
  /** The opening paragraph. The piece's own lede, verbatim. */
  readonly lead?: string;
  readonly className?: string;
}

export function Prose({ children, lead, className }: ProseProps): React.JSX.Element {
  return (
    <div className={className === undefined ? 'mp-prose' : `mp-prose ${className}`}>
      {lead === undefined ? null : <p className="mp-prose__lead">{lead}</p>}
      {children}
    </div>
  );
}
