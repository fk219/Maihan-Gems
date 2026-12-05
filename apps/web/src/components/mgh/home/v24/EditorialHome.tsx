/**
 * apps/web/src/components/mgh/home/v24/EditorialHome.tsx
 *
 * The homepage below the hero, composed on the v24 editorial rhythm:
 *
 *   1  strip     every variety, photographed            (image-led)
 *   2  band      a record, not a listing                (text / photo)
 *   3  grid      loose stones                           (3-up records)
 *   4  pair      finished at the bench                  (two-up)
 *   5  band      design it stone first                  (photo / ink text)
 *   6  band      where was this stone mined             (text / photo)
 *   7  close     a private viewing                      (one action)
 *
 * The hero is NOT in this component. `/` still renders `HeroSection` first,
 * unchanged; this file only owns the sections under it.
 *
 * Every fact here is the record's: a price is printed only when the record
 * carries one, a certificate field only when the report returned one, and a
 * count only where the catalogue counted. Photographs are illustrative and
 * every photographic block says so.
 *
 * Server-compatible.
 */
import Link from 'next/link';

import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { EditorialPair } from '@/components/system/editorial/EditorialPair';
import { EditorialStrip } from '@/components/system/editorial/EditorialStrip';
import { RecordCard } from '@/components/system/RecordCard';

import { formatCarat, formatUsd } from '../format';

export interface EditorialVariety {
  readonly slug: string;
  readonly name: string;
  readonly fact: string;
  readonly href: string;
  readonly image: string;
}

export interface EditorialStone {
  readonly id: string;
  readonly variety: string;
  readonly name: string;
  readonly href: string;
  readonly image: string;
  readonly width: number;
  readonly height: number;
  readonly carat: number;
  readonly price: number;
}

export interface EditorialPiece {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly image: string;
  readonly carat: number;
  readonly price: number;
}

export interface EditorialEvidence {
  readonly name: string;
  readonly report: string;
  readonly fields: ReadonlyArray<{ readonly label: string; readonly value: string }>;
}

const STEPS = [
  {
    number: '01',
    title: 'Choose the stone',
    line: 'Carat, shape and treatment come from the record, not from a preset.',
  },
  {
    number: '02',
    title: 'Fit the mounting',
    line: 'Only the settings whose rules accept that stone are offered.',
  },
  {
    number: '03',
    title: 'Price the commission',
    line: 'Metal and size are added, and the whole price is shown before you commit.',
  },
] as const;

export function EditorialHome({
  varieties,
  stones,
  pieces,
  evidence,
}: {
  varieties: readonly EditorialVariety[];
  stones: readonly EditorialStone[];
  pieces: readonly EditorialPiece[];
  evidence: EditorialEvidence | null;
}): React.JSX.Element {
  const strip = varieties.slice(0, 6).map((variety) => ({
    href: variety.href,
    name: variety.name,
    meta: variety.fact,
    image: {
      src: variety.image,
      alt: `An illustrative photograph of ${variety.name}`,
    },
  }));

  const pair = pieces.map((piece) => ({
    href: piece.href,
    title: piece.name,
    line: `${formatCarat(piece.carat)} · ${formatUsd(piece.price)}`,
    cta: 'View the record',
    image: {
      src: piece.image,
      alt: `An illustrative photograph of ${piece.name}`,
      width: 1152,
      height: 864,
    },
  }));

  return (
    <div className="ed-home">
      {strip.length === 0 ? null : (
        <section className="ed-section ed-section--lead" aria-labelledby="ed-varieties-title">
          <div className="ed-wide">
            <div className="ed-head ed-head--centre">
              <p className="ed-kicker">The vault</p>
              <h2 className="ed-title" id="ed-varieties-title">
                Every variety, photographed.
              </h2>
              <p className="ed-lede">
                Six stones, each with the hardness the catalogue records and a page of its own.
              </p>
            </div>

            <EditorialStrip items={strip} labelledBy="ed-varieties-title" />

            <p className="ed-note">
              <Link className="ed-link" href="/varieties">
                All varieties
              </Link>
            </p>
          </div>
        </section>
      )}

      <EditorialBand
        id="ed-record-band"
        kicker="The record"
        title="A record, not a listing."
        text={
          <p>
            Every stone is published with the laboratory it names and the fields its record
            actually holds. Where a field is absent, the page says so.
          </p>
        }
        facts={
          evidence === null
            ? undefined
            : evidence.fields.map((field) => ({ label: field.label, value: field.value }))
        }
        actions={
          <>
            <Link className="ed-action" href="/gemstones">
              Enter the vault
            </Link>
            <Link className="ed-link" href="/about">
              About the house
            </Link>
          </>
        }
        note={
          evidence === null
            ? 'Illustrative photograph.'
            : `Certificate ${evidence.report}, printed from the record. Illustrative photograph.`
        }
        image={{
          src: '/media/stone-sapphire-pair.jpg',
          alt: 'A matched pair of blue sapphires on a dark ground, an illustrative photograph',
          width: 2505,
          height: 1409,
        }}
      />

      {stones.length === 0 ? null : (
        <section className="ed-section" aria-labelledby="ed-stones-title">
          <div className="ed-wrap">
            <div className="ed-head">
              <p className="ed-kicker">Loose stones</p>
              <h2 className="ed-title" id="ed-stones-title">
                Three stones, three records.
              </h2>
              <p className="ed-lede">
                Each plate opens the record it pictures. Carat and price are the record&rsquo;s;
                the photograph is of the variety.
              </p>
            </div>

            <ul className="mp-grid" role="list">
              {stones.map((stone, index) => (
                <li key={stone.id}>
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
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                </li>
              ))}
            </ul>

            <p className="ed-note">
              Illustrative photographs of the variety. Carat and price are the record&rsquo;s.
            </p>
          </div>
        </section>
      )}

      <EditorialPair
        id="ed-jewellery-pair"
        kicker="The atelier"
        title="Finished at the bench."
        line="Two pieces from the jewellery records, printed with the weight and the price each one carries."
        items={pair}
      />

      <EditorialBand
        id="ed-dyo-band"
        kicker="Design your own"
        title="Design it stone first."
        tone="ink"
        reverse
        text={
          <p>
            The studio starts with a stone it can evidence, then fits the mounting to its shape
            and carat.
          </p>
        }
        actions={
          <Link className="ed-action ed-action--gold" href="/design-your-own">
            Open the configurator
          </Link>
        }
        note="Illustrative photograph of a catalogued mounting."
        image={{
          src: '/media/setting-ring.jpg',
          alt: 'A gold ring mounting photographed on a light ground, an illustrative photograph',
          width: 1152,
          height: 864,
        }}
      />

      <section className="ed-section" aria-labelledby="ed-steps-title">
        <div className="ed-wrap">
          <div className="ed-head">
            <p className="ed-kicker">The three stages</p>
            <h2 className="ed-title" id="ed-steps-title">
              What the studio actually asks.
            </h2>
          </div>

          <ol className="ed-steps">
            {STEPS.map((step) => (
              <li className="ed-step" key={step.number}>
                <span className="ed-step__index">{step.number}</span>
                <h3 className="ed-step__title">{step.title}</h3>
                <p className="ed-step__line">{step.line}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <EditorialBand
        id="ed-gemologist-band"
        kicker="The gemologist"
        title="Where was this stone mined?"
        text={
          <p>
            Answers come from the record, or they do not come. A field the catalogue does not
            carry produces an honest refusal; it never produces a plausible guess.
          </p>
        }
        actions={
          <>
            <Link className="ed-action" href="/concierge">
              Ask the gemologist
            </Link>
            <Link className="ed-link" href="/ar/webar-tz-0131">
              Open the try-on studio
            </Link>
          </>
        }
        note="Illustrative photograph."
        image={{
          src: '/media/jew-sapphire-ring.jpg',
          alt: 'A sapphire and diamond ring photographed on dark velvet, an illustrative photograph',
          width: 1152,
          height: 864,
        }}
      />

      <section className="ed-close" aria-labelledby="ed-close-title">
        <div className="ed-wrap">
          <hr className="ed-rule" />
          <h2 className="ed-close__title" id="ed-close-title">
            See the stone before you decide.
          </h2>
          <p className="ed-close__line">
            A private viewing, in the showroom or by video, with the record open beside the stone.
          </p>
          <Link className="ed-action ed-action--gold" href="/contact">
            Request a private viewing
          </Link>
        </div>
      </section>
    </div>
  );
}
