import Link from 'next/link';

/**
 * The closing invitation: one line and the page's one filled control.
 *
 * The band is obsidian with the gold light rising from below the fold; the
 * line is the page's gold gradient text; the button is the system's gold
 * gradient CTA, a pill with a 54 px body so it is comfortable under a thumb.
 * On a phone the button is full width in the thumb zone; from 768 the line and
 * the button share one baseline.
 */
export function ClosingSection(): React.JSX.Element {
  return (
    <section
      className="mh15-plate mh15-closing"
      data-section="closing"
      data-ground="obsidian-rising"
      aria-labelledby="mh15-closing-title"
    >
      <div className="mh15-wrap mh15-closing__inner">
        <h2 id="mh15-closing-title" className="mh15-closing__line">
          See the stone before you decide.
        </h2>
        <Link href="/contact" className="mh15-closing__button">
          <span>Request a private viewing</span>
          <span aria-hidden="true" className="mh15-closing__arrow">
            &rarr;
          </span>
        </Link>
      </div>
    </section>
  );
}
