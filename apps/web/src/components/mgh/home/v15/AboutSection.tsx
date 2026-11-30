import { SectionAction } from './SectionAction';

/**
 * The house, compact: one statement, one paragraph, one plate and one action.
 * The statement is centred like a chapter opener; the plate is mounted beside
 * the paragraph rather than competing with it. The plate is the illustrative
 * rough tanzanite crystal (docs/IMAGE_CREDITS.md), in the page's 20 px mount
 * with a 16 px window, and its caption says it is a stand-in, not a pictured
 * lot.
 */
export function AboutSection(): React.JSX.Element {
  return (
    <section
      className="mh15-plate mh15-about"
      data-section="about"
      data-ground="paper"
      aria-labelledby="mh15-about-title"
    >
      <div className="mh15-wrap">
        <h2 id="mh15-about-title" className="mh15-about__statement">
          A gemstone house, not a marketplace.
        </h2>

        <div className="mh15-about__body">
          <figure className="mh15-about__plate">
            <span className="mh15-mount mh15-hairline mh15-about__frame">
              <img
                src="/media/stock/tanzanite-rough.jpg"
                alt="A rough violet-blue tanzanite crystal on a dark ground, an illustrative photograph"
                width={1920}
                height={2891}
                loading="lazy"
                decoding="async"
              />
            </span>
            <figcaption className="mh15-note mh15-about__caption">
              Before the bench. Illustrative photograph.
            </figcaption>
          </figure>

          <div className="mh15-about__copy">
            <p className="mh15-body">
              Every stone is published with the laboratory it names and the fields its record
              actually holds. Where a field is absent, the page says so.
            </p>
            <SectionAction href="/about">Read about the house</SectionAction>
          </div>
        </div>
      </div>
    </section>
  );
}
