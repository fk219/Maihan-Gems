import Link from 'next/link';

import { SectionAction } from './SectionAction';

/**
 * The variety band. Every stone variety the catalogue taxonomy carries, each
 * with the catalogue's representative photograph of that variety and the
 * hardness the taxonomy records.
 *
 * From the desktop breakpoint the band is a continuous marquee: one list of
 * links plus one non-interactive duplicate (`aria-hidden`, no focus stops)
 * that makes the loop seamless. Hover or focus pauses it, and reduced motion
 * gets a static, scrollable rail instead of the loop. On a phone it is a snap
 * rail of 48vw cards, so the next stone peeks and the band reads as a rail.
 *
 * Each card is a 20 px tray with the photograph in a 16 px window, the name in
 * the display face and one fact line: the hardness the taxonomy records.
 */
export interface Variety {
  slug: string;
  name: string;
  fact: string;
  href: string;
  image: string;
}

function VarietyCard({ variety }: { variety: Variety }): React.JSX.Element {
  return (
    <Link href={variety.href} className="mh15-card mh15-variety">
      <span className="mh15-card__media">
        {/*
          Eager on purpose. A lazy image inside a horizontally translated
          marquee is only fetched when the intersection observer sees it, so
          the band would show empty trays for the first pass and for every card
          that starts outside the viewport. Eight small plate photographs, all
          of them on screen within one loop, are cheaper than a broken band.
        */}
        <img
          src={variety.image}
          alt=""
          width={1152}
          height={864}
          decoding="async"
        />
      </span>
      <span className="mh15-variety__body">
        <span className="mh15-variety__name">{variety.name}</span>
        <span className="mh15-variety__fact">{variety.fact}</span>
      </span>
    </Link>
  );
}

export function VarietyBand({ varieties }: { varieties: readonly Variety[] }): React.JSX.Element | null {
  if (varieties.length === 0) return null;

  return (
    <section
      className="mh15-plate mh15-varieties"
      data-section="varieties"
      data-ground="obsidian-top"
      aria-labelledby="mh15-varieties-heading"
    >
      <input type="checkbox" id="mh15-band-pause" className="mh15-varieties__pause-input" />

      <div className="mh15-wrap mh15-varieties__intro">
        <h2 id="mh15-varieties-heading" className="mh15-h2">
          Every variety, photographed.
        </h2>
        <p className="mh15-lede">
          Eight stones, each with the hardness the catalogue records and its own page.
        </p>
        <label htmlFor="mh15-band-pause" className="mh15-varieties__pause">
          <span className="mh15-varieties__pause-play">Play the band</span>
          <span className="mh15-varieties__pause-pause">Pause the band</span>
        </label>
      </div>

      <div className="mh15-varieties__rail">
        <div className="mh15-varieties__track">
          <ul className="mh15-varieties__list" aria-labelledby="mh15-varieties-heading">
            {varieties.map((variety) => (
              <li key={variety.slug}>
                <VarietyCard variety={variety} />
              </li>
            ))}
          </ul>

          <ul className="mh15-varieties__list mh15-varieties__list--echo" aria-hidden="true">
            {varieties.map((variety) => (
              <li key={`${variety.slug}-echo`}>
                <span className="mh15-card mh15-variety">
                  <span className="mh15-card__media">
                    <img
                      src={variety.image}
                      alt=""
                      width={1152}
                      height={864}
                      decoding="async"
                    />
                  </span>
                  <span className="mh15-variety__body">
                    <span className="mh15-variety__name">{variety.name}</span>
                    <span className="mh15-variety__fact">{variety.fact}</span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mh15-wrap mh15-varieties__foot">
        <p className="mh15-note">Illustrative photographs.</p>
        <SectionAction href="/varieties">See all varieties</SectionAction>
      </div>
    </section>
  );
}
