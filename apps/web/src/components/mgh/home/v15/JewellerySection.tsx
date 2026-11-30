import Link from 'next/link';

import { formatCarat, formatUsd } from '../format';
import { SectionAction } from './SectionAction';

/**
 * Jewellery: two finished pieces and the mountings they can be built on.
 *
 * On a phone the order is headline, photograph, ledger, action: the section
 * says what it is, shows the bench, then gives the records and the way in.
 * From 1024 the ledger and the action move into the left column and the
 * photograph becomes a portrait plate on the right, so the section reads as a
 * bench sheet rather than as a card row.
 *
 * The lead plate is the first piece's own catalogue photograph, mounted in the
 * same 20 px frame and 16 px window every other image on the page uses. The
 * two pieces print with the carat and price the record carries; the ledger
 * rows are cards because they are links.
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
  const lead = pieces[0];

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

        {lead === undefined ? null : (
          <figure className="mh15-jewellery__plate">
            <span className="mh15-mount mh15-hairline mh15-jewellery__frame">
              <img
                src={lead.image}
                alt=""
                width={900}
                height={1200}
                loading="lazy"
                decoding="async"
              />
            </span>
            <figcaption className="mh15-note mh15-jewellery__caption">Record photograph</figcaption>
          </figure>
        )}

        <div className="mh15-jewellery__body">
          {pieces.length > 0 ? (
            <ul className="mh15-ledger" role="list">
              {pieces.map((piece) => (
                <li key={piece.id}>
                  <Link href={piece.href} className="mh15-ledger__row mh15-hairline">
                    <span className="mh15-ledger__name">{piece.name}</span>
                    <span className="mh15-ledger__fact">
                      {formatCarat(piece.carat)}
                      <span aria-hidden="true"> · </span>
                      {formatUsd(piece.price)}
                    </span>
                    <span aria-hidden="true" className="mh15-ledger__arrow">
                      &rarr;
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <p className="mh15-jewellery__mountings">
            Mountings are catalogued for rings, earrings and pendants.
          </p>

          <SectionAction href="/jewellery">Enter the jewellery rooms</SectionAction>
        </div>
      </div>
    </section>
  );
}
