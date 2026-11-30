import { SectionAction } from './SectionAction';

/**
 * Design your own: the three real stages of a commission, nothing else. The
 * numbers are a sequence, not decoration: the studio genuinely moves from the
 * stone to the mounting to the price in that order.
 *
 * The band is the page's text-only surface on obsidian: flat, so the two lit
 * bands (the variety rail above and the closing invitation below) keep the
 * light as a signal rather than as wallpaper. "stone" is the page's one
 * metallic word: a gold gradient clipped to the type, with a solid gold
 * fallback that already clears AA on this ground.
 */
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

export function DesignYourOwnSection(): React.JSX.Element {
  return (
    <section
      className="mh15-plate mh15-dyo"
      data-section="design-your-own"
      data-ground="obsidian"
      aria-labelledby="mh15-dyo-title"
    >
      <div className="mh15-wrap mh15-dyo__grid">
        <div className="mh15-dyo__head">
          <h2 id="mh15-dyo-title" className="mh15-h2">
            Design it <span className="mh15-gold-text">stone</span> first.
          </h2>
          <p className="mh15-lede">
            The studio starts with a stone it can evidence, then fits the mounting to its shape
            and carat.
          </p>
          <SectionAction href="/design-your-own">Open the configurator</SectionAction>
        </div>

        <ol className="mh15-dyo__steps">
          {STEPS.map((step) => (
            <li key={step.number} className="mh15-panel mh15-dyo__step">
              <span className="mh15-label mh15-dyo__num">{step.number}</span>
              <h3 className="mh15-h3">{step.title}</h3>
              <p className="mh15-meta">{step.line}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
