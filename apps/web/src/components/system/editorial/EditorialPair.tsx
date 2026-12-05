/**
 * apps/web/src/components/system/editorial/EditorialPair.tsx
 *
 * The two-up band: two 7:5 photographs, a title, one line and one text link
 * each, centred under the media. The reference's `554 x 396` pair at 1440.
 *
 * One anchor covers each item, so the pair is two tab stops, not six. The
 * item's title is a real heading inside the anchor, so the link name is the
 * destination and the document keeps its outline.
 *
 * Honesty: the photographs are illustrative, and the band says so once under
 * the pair rather than repeating a label on every plate.
 *
 * Server-compatible.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface EditorialPairItem {
  readonly href: string;
  readonly title: string;
  readonly line: string;
  readonly image: {
    readonly src: string;
    readonly alt: string;
    readonly width?: number;
    readonly height?: number;
  };
  readonly cta: string;
}

export interface EditorialPairProps {
  readonly id?: string;
  readonly kicker?: string;
  readonly title?: string;
  readonly line?: string;
  readonly items: readonly EditorialPairItem[];
  /** Shown once under the pair. Pass null when the caller labels each plate. */
  readonly note?: string | null;
  readonly bleed?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}

export function EditorialPair({
  id,
  kicker,
  title,
  line,
  items,
  note = 'Photographs are illustrative.',
  bleed = false,
  className,
  children,
}: EditorialPairProps): React.JSX.Element | null {
  if (items.length === 0) return null;

  return (
    <section
      className={['ed-section', bleed ? 'ed-bleed' : '', className ?? ''].filter(Boolean).join(' ')}
      id={id}
      aria-labelledby={id === undefined ? undefined : `${id}-title`}
    >
      <div className="ed-wrap">
        {title === undefined ? null : (
          <div className="ed-head ed-head--centre">
            {kicker === undefined ? null : <p className="ed-kicker">{kicker}</p>}
            <h2 className="ed-title" id={id === undefined ? undefined : `${id}-title`}>
              {title}
            </h2>
            {line === undefined ? null : <p className="ed-lede">{line}</p>}
          </div>
        )}

        <ul className="ed-pair" role="list">
          {items.map((item) => (
            <li key={item.href}>
              <Link className="ed-pair__item" href={item.href}>
                <span className="ed-pair__media">
                  <img
                    src={item.image.src}
                    alt={item.image.alt}
                    width={item.image.width ?? 1152}
                    height={item.image.height ?? 864}
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="ed-pair__body">
                  <h3 className="ed-pair__title">{item.title}</h3>
                  <span className="ed-pair__line">{item.line}</span>
                  <span className="ed-pair__cta">{item.cta}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {note === null ? null : <p className="ed-note">{note}</p>}
        {children}
      </div>
    </section>
  );
}
