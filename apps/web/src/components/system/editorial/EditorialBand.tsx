/**
 * apps/web/src/components/system/editorial/EditorialBand.tsx
 *
 * The full-bleed editorial band: one photograph, one text panel, 50/50.
 * Measured from the reference at 1440 x 675 (720 media + 720 text), and
 * translated in styles/editorial-v24.css.
 *
 * The media sits first in the DOM and the `reverse` prop only changes its
 * column, so the reading order is always photograph then statement.
 *
 * Honesty: every photograph on this band is illustrative unless the caller
 * passes a caption that says otherwise. The default caption is "Illustrative
 * photograph" and it renders inside the media figure, over a scrim, never as
 * an unlabelled claim.
 *
 * Server-compatible: no client state.
 */
import type { ReactNode } from 'react';

export interface EditorialFact {
  readonly label: string;
  readonly value: string;
}

export interface EditorialBandProps {
  readonly image: {
    readonly src: string;
    readonly width?: number;
    readonly height?: number;
    /** Describe the photograph, not the product. */
    readonly alt: string;
  };
  readonly kicker?: string;
  readonly title: string;
  readonly text?: ReactNode;
  readonly facts?: readonly EditorialFact[];
  readonly actions?: ReactNode;
  readonly note?: string;
  /** Media moves to the right column on desktop. */
  readonly reverse?: boolean;
  readonly tone?: 'paper' | 'ink';
  /** Caption for the media scrim. Pass null to omit it. */
  readonly caption?: string | null;
  readonly headingLevel?: 'h2' | 'h3';
  /** True when the band is a child of `.mp-flow` and must span the frame. */
  readonly bleed?: boolean;
  readonly id?: string;
  readonly className?: string;
}

export function EditorialBand({
  image,
  kicker,
  title,
  text,
  facts,
  actions,
  note,
  reverse = false,
  tone = 'paper',
  caption = 'Illustrative photograph',
  headingLevel = 'h2',
  bleed = false,
  id,
  className,
}: EditorialBandProps): React.JSX.Element {
  const Heading = headingLevel;
  const classes = [
    'ed-band',
    bleed ? 'ed-bleed' : '',
    reverse ? 'ed-band--reverse' : '',
    tone === 'ink' ? 'ed-band--ink' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={classes} id={id} aria-labelledby={id === undefined ? undefined : `${id}-title`}>
      <figure className="ed-band__media">
        <img
          src={image.src}
          alt={image.alt}
          width={image.width ?? 1152}
          height={image.height ?? 864}
          loading="lazy"
          decoding="async"
        />
        {caption === null ? null : <figcaption className="ed-band__caption">{caption}</figcaption>}
      </figure>

      <div className="ed-band__body">
        {kicker === undefined ? null : <p className="ed-kicker">{kicker}</p>}
        <Heading className="ed-band__title" id={id === undefined ? undefined : `${id}-title`}>
          {title}
        </Heading>
        {text === undefined ? null : <div className="ed-band__text">{text}</div>}

        {facts === undefined || facts.length === 0 ? null : (
          <dl className="ed-band__facts">
            {facts.map((fact) => (
              <div className="ed-band__fact" key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {actions === undefined ? null : <div className="ed-actions">{actions}</div>}
        {note === undefined ? null : <p className="ed-band__note">{note}</p>}
      </div>
    </section>
  );
}
