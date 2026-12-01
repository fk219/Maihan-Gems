/**
 * apps/web/src/components/commerce/CheckoutSteps.tsx
 *
 * The one checkout stepper. Three stages, one position, one set of labels, and
 * the same three states everywhere it renders:
 *
 *   completed  behind the flow: a check mark, ink ground, label in ink
 *   current    the stage the flow is on: gold hairline ring, `aria-current`
 *   upcoming   not reached: hairline ring, muted label
 *
 * The state is spoken (`Completed` / `Current step` / `Not started`) and the
 * mark changes shape, so the control never signals by colour alone.
 *
 * The three `/checkout/*` routes are entry aliases of one stateful flow, so the
 * stepper is driven by the flow's real stage and never by the URL. A stepper
 * that claimed a stage the flow has not reached would be a lie; this one cannot
 * drift, because the flow passes its own `current` on every render.
 *
 * Server-compatible: no state, no handlers.
 */
export type CheckoutStage = 1 | 2 | 3;

export interface CheckoutStepsProps {
  readonly current: CheckoutStage;
  readonly className?: string;
}

const STAGES = [
  { n: 1, label: 'Order summary' },
  { n: 2, label: 'Secure payment' },
  { n: 3, label: 'Order confirmation' },
] as const;

const STATE_WORD = {
  completed: ', completed',
  current: ', current step',
  upcoming: ', not started',
} as const;

export function CheckoutSteps({ current, className }: CheckoutStepsProps): React.JSX.Element {
  const classes = ['mp-progress', className ?? ''].filter(Boolean).join(' ');

  return (
    <ol className={classes} aria-label="Checkout progress">
      {STAGES.map((stage) => {
        const state =
          stage.n < current ? 'completed' : stage.n === current ? 'current' : 'upcoming';

        return (
          <li
            key={stage.n}
            className="mp-progress__item"
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="mp-progress__mark" aria-hidden="true">
              {state === 'completed' ? '✓' : stage.n}
            </span>
            <span className="mp-progress__rail" aria-hidden="true" />
            <span className="mp-progress__label">
              {stage.label}
              <span className="visually-hidden">{STATE_WORD[state]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
