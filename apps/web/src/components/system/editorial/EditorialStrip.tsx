/**
 * apps/web/src/components/system/editorial/EditorialStrip.tsx
 *
 * The category strip: square plates with one uppercase label and one fact
 * under each. Six across at 1440 (the reference's 208 px squares), four at
 * tablet, three mid, two on a phone.
 *
 * A strip is a set of destinations, not of records: no price, no badge, and
 * every label is the destination's real name. The count under a label is the
 * destination's real count when the caller has one.
 *
 * Server-compatible.
 */
import Link from 'next/link';

export interface EditorialStripItem {
  readonly href: string;
  readonly name: string;
  readonly meta?: string;
  /** Optional anchor target, for a page whose header links into this strip. */
  readonly id?: string;
  readonly image: { readonly src: string; readonly alt: string };
}

export interface EditorialStripProps {
  readonly items: readonly EditorialStripItem[];
  readonly id?: string;
  readonly labelledBy?: string;
  readonly bleed?: boolean;
  readonly className?: string;
  /** Six across (the reference) or three, when the taxonomy has three rooms. */
  readonly layout?: 'six' | 'three';
  /** Caption line under the strip. Defaults to the illustrative notice. */
  readonly note?: string | null;
}

export function EditorialStrip({
  items,
  id,
  labelledBy,
  bleed = false,
  className,
  layout = 'six',
  note = 'Photographs are illustrative.',
}: EditorialStripProps): React.JSX.Element | null {
  if (items.length === 0) return null;

  return (
    <div
      className={['ed-strip-shell', bleed ? 'ed-bleed' : '', className ?? ''].filter(Boolean).join(' ')}
      id={id}
      aria-labelledby={labelledBy}
    >
      <ul className={['ed-strip', layout === 'three' ? 'ed-strip--three' : ''].filter(Boolean).join(' ')} role="list">
        {items.map((item) => (
          <li key={item.href} id={item.id}>
            <Link className="ed-strip__item" href={item.href}>
              <span className="ed-strip__media">
                <img
                  src={item.image.src}
                  alt={item.image.alt}
                  width={1152}
                  height={864}
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span className="ed-strip__label">
                {item.name}
                {item.meta === undefined ? null : <span className="ed-strip__meta">{item.meta}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {note === null ? null : <p className="ed-note">{note}</p>}
    </div>
  );
}
