import { RecordCard } from '@/components/system/RecordCard';

import { formatCarat, formatUsd } from '../format';
import { SectionAction } from './SectionAction';

/**
 * Jewellery: two finished pieces, in the same record card the rest of the site
 * uses.
 *
 * On a phone the order is headline, the two cards, the mountings line, the
 * action: the section says what it is, shows the records, then gives the way
 * in. From 1024 the copy column and the cards sit side by side, so the section
 * reads as a bench sheet rather than a card row.
 *
 * Each card prints the carat and the price the record carries. No record
 * photograph is borrowed for a piece that has none.
 */
export interface Piece {
  id: string;
  name: string;
  href: string;
  image: string;
  carat: number;
  price: number;
}

export function JewellerySection({ pieces }: { pieces: readonly Piece[] }): React.JSX.Element {
  return (
    <section
      className="mh15-plate mh15-jewellery"
      data-section="jewellery"
      data-ground="obsidian"
      aria-labelledby="mh15-jewellery-title"
    >
      <div className="mh15-wrap mh15-jewellery__grid">
        <header className="mh15-jewellery__head">
          <h2 id="mh15-jewellery-title" className="mh15-h2">
            Finished at the bench.
          </h2>
          <p className="mh15-lede">
            Two atelier pieces, and the mountings a loose stone can be set into.
          </p>
        </header>

        <div className="mh15-jewellery__body">
          <p className="mh15-jewellery__mountings">
            Mountings are catalogued for rings, earrings and pendants.
          </p>

          <SectionAction href="/jewellery">Enter the jewellery rooms</SectionAction>
        </div>

        {pieces.length === 0 ? null : (
          <ul className="mh15-jewellery__cards" role="list">
            {pieces.map((piece) => (
              <li key={piece.id}>
                <RecordCard
                  kind="product"
                  href={piece.href}
                  name={piece.name}
                  facts={[formatCarat(piece.carat)]}
                  price={formatUsd(piece.price)}
                  image={{ src: piece.image, width: 900, height: 1200 }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
