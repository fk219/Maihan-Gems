import { RecordCard } from '@/components/system/RecordCard';

import { formatCarat, formatUsd } from '../format';
import { SectionAction } from './SectionAction';

/**
 * The collection: loose stones, image led, on the page's gold leaf ground.
 *
 * The tray is three plates from the catalogue's stone records, each plate a
 * link to that record, each caption carrying only what the record returns:
 * the variety, the carat and the price. No record, no plate.
 *
 * At 390 the tray is a 78 vw snap rail, so the next stone peeks; from 768 it
 * becomes the grid the tray was always composed for. The middle plate drops on
 * the wide grid so the tray is asymmetric rather than a repeated card block.
 *
 * The card is the canonical RecordCard. Its image is the illustrative
 * photograph of the variety, said so in the section's own note; the carat and
 * the price are the record's.
 */
export interface Stone {
  id: string;
  variety: string;
  name: string;
  href: string;
  image: string;
  width: number;
  height: number;
  carat: number;
  price: number;
}

export function CollectionSection({ stones }: { stones: readonly Stone[] }): React.JSX.Element | null {
  if (stones.length === 0) return null;

  return (
    <section
      className="mh15-plate mh15-collection"
      data-section="collection"
      data-ground="gold-leaf"
      aria-labelledby="mh15-collection-title"
    >
      <div className="mh15-wrap">
        <div className="mh15-collection__head">
          <h2 id="mh15-collection-title" className="mh15-h2">
            Loose stones.
          </h2>
          <p className="mh15-lede">
            Three vault records, with the carat, the price and the photograph each one holds.
          </p>
        </div>

        <ul className="mh15-tray" role="list">
          {stones.map((stone) => (
            <li key={stone.id} className="mh15-tray__item">
              <RecordCard
                kind="gemstone"
                href={stone.href}
                name={stone.name}
                facts={[stone.variety, formatCarat(stone.carat)]}
                price={formatUsd(stone.price)}
                image={{
                  src: stone.image,
                  width: stone.width,
                  height: stone.height,
                  alt: `Illustrative photograph of ${stone.variety}`,
                }}
              />
            </li>
          ))}
        </ul>

        <div className="mh15-collection__foot">
          <SectionAction href="/gemstones">Enter the collection</SectionAction>
          <p className="mh15-note">
            Illustrative photographs of the variety. Carat and price are the record&rsquo;s.
          </p>
        </div>
      </div>
    </section>
  );
}
