/**
 * apps/web/src/components/system/SectionHeader.tsx
 *
 * The in-page section pattern: eyebrow, H2, one optional line, one optional
 * action, on one grid. Used for every block that follows a masthead.
 *
 * Server-compatible.
 */
import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  readonly id?: string;
  /** Optional because the page already carries its one eyebrow; a section
   *  eyebrow is only used where it names a different taxonomy level. */
  readonly eyebrow?: string;
  readonly title: string;
  readonly line?: string;
  readonly action?: ReactNode;
  readonly as?: 'h2' | 'h3';
}

export function SectionHeader({
  id,
  eyebrow,
  title,
  line,
  action,
  as = 'h2',
}: SectionHeaderProps): React.JSX.Element {
  const Heading = as;

  return (
    <div className="mp-section">
      <div>
        {eyebrow === undefined ? null : <p className="mp-eyebrow">{eyebrow}</p>}
        <Heading className="mp-h2" id={id}>
          {title}
        </Heading>
        {line === undefined ? null : <p className="mp-section__line">{line}</p>}
      </div>

      {action === undefined ? null : <div className="mp-section__action">{action}</div>}
    </div>
  );
}
