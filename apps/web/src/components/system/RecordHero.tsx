/**
 * apps/web/src/components/system/RecordHero.tsx
 *
 * The dedicated hero every record page gets. One plate, one photograph (or a
 * composed plate with an honest caption), one identity column.
 *
 * Composition: breadcrumb above, then a 28 px plate on the paper stage split
 * into media and identity. On a phone the media sits above the identity.
 *
 * The identity column carries, in order: kind eyebrow, H1 name, one-line
 * description, the fact grid (carat / origin / evidence), the price, the
 * primary action and one quiet secondary action. Gold is used once, on the
 * primary action; the plate's own hairline is the only other metal.
 *
 * Callers may pass `media` (a gallery) and `panel` (an interactive buy block)
 * instead of the plain image and the default actions. That keeps a product
 * page's price and controls rendered exactly once, inside the hero.
 *
 * Server-compatible: the hero is layout; interactive children are supplied by
 * the route as client components.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageCrumbs, type Crumb } from './PageMasthead.js';
import type { RecordImage, RecordKind } from './RecordCard.js';

const KIND_LABEL: Record<RecordKind, string> = {
  gemstone: 'Loose stone',
  pair: 'Matched pair',
  setting: 'Setting',
  product: 'Piece',
  family: 'Gemstone family',
};

export interface RecordFact {
  readonly label: string;
  readonly value: string;
}

export interface RecordHeroProps {
  readonly kind: RecordKind;
  readonly name: string;
  readonly crumbs?: readonly Crumb[];
  readonly eyebrow?: string;
  readonly description?: string;
  readonly facts?: readonly RecordFact[];
  readonly price?: string | null;
  readonly priceNote?: string | null;
  readonly evidence?: string | null;
  readonly badge?: string | null;
  readonly image?: RecordImage | null;
  readonly noImageCaption?: string;
  /** Overrides the plain image slot (a record gallery). */
  readonly media?: ReactNode;
  /** A link action pair when the route has no interactive panel. */
  readonly primaryAction?: { readonly href: string; readonly label: string };
  readonly secondaryAction?: { readonly href: string; readonly label: string };
  /** An interactive buy block. Supplied by the route, rendered once. */
  readonly panel?: ReactNode;
  readonly priority?: boolean;
}

export function RecordHero({
  kind,
  name,
  crumbs,
  eyebrow,
  description,
  facts,
  price,
  priceNote,
  evidence,
  badge,
  image,
  noImageCaption = 'No photograph on file',
  media,
  primaryAction,
  secondaryAction,
  panel,
  priority = false,
}: RecordHeroProps): React.JSX.Element {
  const hasImage = image !== undefined && image !== null;

  return (
    <div className="mp-hero-scope">
      {crumbs === undefined ? null : <PageCrumbs crumbs={crumbs} />}

      <section className="mp-hero" aria-labelledby="mp-record-name">
        <div
          className="mp-hero__media"
          data-media={media === undefined ? 'image' : 'custom'}
        >
          {media !== undefined ? (
            media
          ) : hasImage ? (
            <img
              src={image.src}
              alt={image.alt ?? ''}
              width={image.width ?? 1200}
              height={image.height ?? 1500}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
            />
          ) : (
            <>
              <span className="mp-hero__plate" aria-hidden="true" />
              <span className="mp-hero__caption">{noImageCaption}</span>
            </>
          )}

          {badge === undefined || badge === null ? null : (
            <span className="mp-card__badge">{badge}</span>
          )}
        </div>

        <div className="mp-hero__body">
          <p className="mp-eyebrow">{eyebrow ?? KIND_LABEL[kind]}</p>

          <h1 className="mp-h1" id="mp-record-name">
            {name}
          </h1>

          {description === undefined ? null : <p className="mp-lede">{description}</p>}

          {facts === undefined || facts.length === 0 ? null : (
            <dl className="mp-hero__facts">
              {facts.map((fact) => (
                <div className="mp-hero__fact" key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {price === undefined || price === null ? null : (
            <p className="mp-hero__price">
              <span className="mp-hero__price-value">{price}</span>
              {priceNote === undefined || priceNote === null ? null : (
                <span className="mp-hero__price-note">{priceNote}</span>
              )}
            </p>
          )}

          {evidence === undefined || evidence === null ? null : (
            <p>
              <span className="mp-hero__evidence">{evidence}</span>
            </p>
          )}

          {panel === undefined ? null : <div className="mp-hero__panel">{panel}</div>}

          {primaryAction === undefined && secondaryAction === undefined ? null : (
            <div className="mp-hero__actions">
              {primaryAction === undefined ? null : (
                <Link className="mp-action mp-action--primary" href={primaryAction.href}>
                  {primaryAction.label}
                </Link>
              )}
              {secondaryAction === undefined ? null : (
                <Link className="mp-action" href={secondaryAction.href}>
                  {secondaryAction.label}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
