import { SectionAction } from './SectionAction';

/**
 * Virtual try-on, shown as a device rather than a promise: one stone
 * photograph inside a phone frame, the headline and the action on the same
 * optical line, and a caption that says the photograph is illustrative.
 *
 * The frame is 26 px (the system's dock radius) and its 20 px screen is the
 * only nested radius on the page that is not 16, because a device is a
 * device. The bench light behind it is one soft gold wash, not a glow.
 */
export function TryOnSection(): React.JSX.Element {
  return (
    <section
      className="mh15-plate mh15-tryon"
      data-section="try-on"
      data-ground="obsidian"
      aria-labelledby="mh15-tryon-title"
    >
      <div className="mh15-wrap mh15-tryon__stage">
        <div className="mh15-tryon__copy">
          <h2 id="mh15-tryon-title" className="mh15-h2">
            See it on your hand.
          </h2>
          <p className="mh15-lede">
            A calibrated stone against the hand or the ear, with the camera staying on your
            device.
          </p>
          <SectionAction href="/ar/webar-tz-0131">Open the try-on studio</SectionAction>
        </div>

        <figure className="mh15-tryon__phone">
          <span className="mh15-tryon__screen">
            <span className="mh15-tryon__glass">
              <img
                src="/media/jew-sapphire-ring.jpg"
                alt="A sapphire and diamond ring photographed on black velvet, an illustrative photograph"
                width={1152}
                height={864}
                loading="lazy"
                decoding="async"
              />
            </span>
          </span>
          <figcaption className="mh15-note mh15-tryon__caption">
            Illustrative photograph
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
