/**
 * apps/web/src/components/editorial/NextReading.tsx
 *
 * The quiet close of an editorial page: one heading and one or two real
 * destinations, on the same taxonomy link the catalogue uses for a room or a
 * colour. It is what stops a leaf page from being a dead end.
 *
 * It never repeats the current page: the caller passes what comes next.
 * Server-compatible.
 */
import Link from 'next/link';

export interface NextReadingLink {
  readonly label: string;
  readonly href: string;
  /** A date, a reading time, a city. Never a marketing claim. */
  readonly meta?: string;
}

export interface NextReadingProps {
  /** A stable id for the section's accessible name. */
  readonly id: string;
  readonly title: string;
  readonly links: readonly NextReadingLink[];
}

export function NextReading({ id, title, links }: NextReadingProps): React.JSX.Element {
  const headingId = `${id}-title`;

  return (
    <section className="mp-next" aria-labelledby={headingId}>
      <h2 className="mp-next__title" id={headingId}>
        {title}
      </h2>

      <ul className="mp-taxon-list" role="list">
        {links.map((link) => (
          <li key={link.href}>
            <Link className="mp-taxon" href={link.href}>
              <span className="mp-taxon__name">{link.label}</span>
              {link.meta === undefined ? null : <span className="mp-taxon__meta">{link.meta}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
