import Link from 'next/link';

import { HomeSearch } from '../HomeSearch';

/**
 * The hero. Composition is frozen by the brief and has not moved a pixel:
 * full viewport height, edge to edge, one photograph, the slogan centred on
 * the viewport's own centre line, the catalogue search beneath it, one quiet
 * alternative link under that.
 *
 * The only change in this edition is inside the search: its skin, not its
 * behaviour. See styles/home-hero.css and HomeSearch.tsx.
 *
 * The photograph is the catalogue's representative tanzanite on black velvet.
 * It is a stand-in, not a pictured lot, so it carries a descriptive alt and the
 * site-wide demo badge remains the visible notice.
 */
export function HeroSection(): React.JSX.Element {
  return (
    <section
      className="mh15-hero"
      data-section="hero"
      data-ground="photo"
      aria-labelledby="mh15-hero-title"
    >
      <div className="mh15-hero__plate">
        <img
          src="/media/stone-tanzanite.jpg"
          alt="A cut violet-blue tanzanite on black velvet, an illustrative catalogue photograph"
          width={1152}
          height={864}
          fetchPriority="high"
          decoding="async"
        />
      </div>
      <div className="mh15-hero__veil" aria-hidden="true" />

      <div className="mh15-hero__inner">
        <h1 id="mh15-hero-title" className="mh15-hero__title">
          The stone comes first.
        </h1>

        <div className="mh15-hero__tail">
          <div className="mh15-hero__search">
            <HomeSearch />
          </div>

          <p className="mh15-hero__alt">
            <Link href="/concierge">
              <span className="mh15-hero__alt-label">Ask a gemologist</span>
              <span aria-hidden="true"> &rarr;</span>
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
