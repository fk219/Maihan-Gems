/**
 * apps/web/src/components/system/RecordCard.tsx
 *
 * The canonical record card. One design for every record on the storefront:
 * a loose stone, a matched pair, a setting, a finished piece.
 *
 * Geometry is concentric by construction: 20 px tray, 4 px mount, 16 px image
 * (20 - 2 x 4 = 12 would not be concentric on the corner; the mount is the
 * 4 px padding and the image radius is 16 so the two arcs share a centre).
 *
 * Content contract, one line each:
 *   kind     the taxonomy label, in gold
 *   name     one line, Montserrat 600, 15-16 px
 *   facts    one line (up to two at a narrow width), Manrope 14 px, tabular
 *   price    one price, or one evidence chip, never both invented
 *   action   one visual action cue inside the same anchor
 *
 * ONE anchor covers the whole card, so there is one tab stop and one click
 * target. No nested link, no nested button: the card is a navigation, not a
 * control panel.
 *
 * Honesty: with no photograph the card renders a composed light plate and a
 * visible caption ("No photograph on file"). It never borrows a sibling
 * record's image and never renders a stock stand-in for a record.
 *
 * Server-compatible.
 */
import Link from 'next/link';

export type RecordKind = 'gemstone' | 'pair' | 'setting' | 'product' | 'family';

export interface RecordImage {
  readonly src: string;
  readonly width?: number;
  readonly height?: number;
  /** Omit for a decorative image: the record name sits beside it. */
  readonly alt?: string;
}

export interface RecordCardProps {
  readonly kind: RecordKind;
  readonly href: string;
  readonly name: string;
  readonly facts?: readonly string[];
  /** A formatted price string. Omit when the record carries no price. */
  readonly price?: string | null;
  /** A short evidence label, e.g. "GIA 2215 4471" or "In the vault". */
  readonly evidence?: string | null;
  readonly badge?: string | null;
  readonly image?: RecordImage | null;
  /** Visible caption when the record has no photograph. */
  readonly noImageCaption?: string;
  /** Eager only for the first row of a page; everything else is lazy. */
  readonly loading?: 'eager' | 'lazy';
  readonly className?: string;
  /**
   * Render the same surface without a link. Used only by a decorative echo
   * (the marquee duplicate), which must never add a second focus stop.
   */
  readonly staticCard?: boolean;
}

const KIND_LABEL: Record<RecordKind, string> = {
  gemstone: 'Loose stone',
  pair: 'Matched pair',
  setting: 'Setting',
  product: 'Piece',
  family: 'Gemstone family',
};

export function RecordCard({
  kind,
  href,
  name,
  facts,
  price,
  evidence,
  badge,
  image,
  noImageCaption = 'No photograph on file',
  loading = 'lazy',
  className,
  staticCard = false,
}: RecordCardProps): React.JSX.Element {
  const hasImage = image !== undefined && image !== null;
  const factLine = (facts ?? []).filter((fact) => fact.trim().length > 0).join(' · ');
  const hasFoot = (price !== undefined && price !== null) || (evidence !== undefined && evidence !== null);

  const content = (
    <>
      <span className="mp-card__media">
        {hasImage ? (
          <img
            src={image.src}
            alt={image.alt ?? ''}
            width={image.width ?? 900}
            height={image.height ?? 1125}
            loading={loading}
            decoding="async"
          />
        ) : (
          <>
            <span className="mp-card__plate" aria-hidden="true" />
            <span className="mp-card__noimage">{noImageCaption}</span>
          </>
        )}

        {badge === undefined || badge === null ? null : (
          <span className="mp-card__badge">{badge}</span>
        )}
      </span>

      <span className="mp-card__body">
        <span className="mp-card__kind">{KIND_LABEL[kind]}</span>
        <h3 className="mp-card__name">{name}</h3>
        {factLine.length === 0 ? null : <span className="mp-card__facts">{factLine}</span>}

        {hasFoot ? (
          <span className="mp-card__foot">
            {price === undefined || price === null ? null : (
              <span className="mp-card__price">{price}</span>
            )}
            {evidence === undefined || evidence === null ? null : (
              <span className="mp-card__evidence">{evidence}</span>
            )}
          </span>
        ) : null}

        <span className="mp-card__action">
          View the record
          <span className="mp-card__arrow" aria-hidden="true">
            →
          </span>
        </span>
      </span>
    </>
  );

  return (
    <article className={className === undefined ? 'mp-card' : `mp-card ${className}`}>
      {staticCard ? (
        <div className="mp-card__link">{content}</div>
      ) : (
        <Link className="mp-card__link" href={href}>
          {content}
        </Link>
      )}
    </article>
  );
}
