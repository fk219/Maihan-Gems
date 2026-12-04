/**
 * apps/web/src/components/system/EditorialCard.tsx
 *
 * The canonical record card's sibling for a written entry: a journal piece, a
 * policy, a salon, a house page. Same 20 px tray, same 4 px mount, same gold
 * kind label, same Montserrat name, same body order, same one-anchor rule and
 * same focus ring, so an index of writing reads as the same site as the
 * catalogue.
 *
 * It carries no media. An editorial entry has no photograph, and inventing a
 * stone photograph to fill the 4:5 window would claim an image the piece does
 * not have. The band holds the entry's own kind and date instead.
 *
 * Server-compatible.
 */
import Link from 'next/link';

export interface EditorialCardProps {
  readonly href: string;
  /** The taxonomy label, in gold: "Journal", "Policy", "Salon", "The house". */
  readonly kind: string;
  readonly name: string;
  /** The entry's own lede, unedited. */
  readonly excerpt?: string;
  /** A date, a reading time, an address. Tabular, muted, one line. */
  readonly meta?: string;
  /** The action cue inside the same anchor. */
  readonly action?: string;
  readonly className?: string;
}

export function EditorialCard({
  href,
  kind,
  name,
  excerpt,
  meta,
  action = 'Read on',
  className,
}: EditorialCardProps): React.JSX.Element {
  return (
    <article className={className === undefined ? 'mp-card mp-card--editorial' : `mp-card mp-card--editorial ${className}`}>
      <Link className="mp-card__link" href={href}>
        <span className="mp-ecard__band">
          <span className="mp-card__kind">{kind}</span>
          {meta === undefined ? null : <span className="mp-ecard__meta">{meta}</span>}
        </span>

        <span className="mp-card__body">
          <h3 className="mp-card__name mp-ecard__name">{name}</h3>
          {excerpt === undefined ? null : <span className="mp-ecard__excerpt">{excerpt}</span>}

          <span className="mp-card__action mp-ecard__action">
            {action}
            <span className="mp-card__arrow" aria-hidden="true">
              →
            </span>
          </span>
        </span>
      </Link>
    </article>
  );
}
