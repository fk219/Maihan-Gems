/**
 * apps/web/src/components/commerce/CommerceLine.tsx
 *
 * The record card, in row form. Cart lines, checkout selection lines and order
 * receipt lines all read the same way:
 *
 *   kind      the taxonomy label, in gold, 11 px / 700 / 0.12em
 *   name      one line of Montserrat 600
 *   facts     Manrope 14 px, tabular, muted
 *   qty       a labelled number (the label is spoken, and shown on a phone)
 *   amount    a tabular number; the currency is named once by the header
 *   remove    a 44 px square control, only where removal is a real action
 *
 * Honesty: with no photograph the composed plate stands in, exactly as it does
 * on the card. Nothing borrows a sibling record's image and nothing renders a
 * stock stand-in.
 *
 * Server-compatible: no state, no handlers of its own. The remove control is
 * passed in as a slot so this module never owns a callback.
 */
import type { ReactNode } from 'react';

export interface CommerceLineImage {
  readonly src: string;
  readonly alt?: string;
}

export interface CommerceLineProps {
  /** The record's kind, e.g. "Loose stone". */
  readonly kind: string;
  readonly name: string;
  readonly facts?: readonly string[];
  readonly quantity?: number;
  /** A formatted number from `moneyCell`; never a currency-formatted string. */
  readonly amount: string;
  /** Named for assistive tech only; the column header carries it visually. */
  readonly currency: string;
  readonly image?: CommerceLineImage | null;
  /** The remove control, rendered into the row's action cell. */
  readonly removeAction?: ReactNode;
  /**
   * A destination for the whole row. The line becomes one anchor with one tab
   * stop, exactly as the record card is one anchor. An order ledger row uses
   * this; a cart row does not (its only control is remove). Do not pass both
   * `href` and `removeAction`: a button inside a link is not a control.
   */
  readonly href?: string;
}

export function CommerceLine({
  kind,
  name,
  facts,
  quantity,
  amount,
  currency,
  image,
  removeAction,
  href,
}: CommerceLineProps): React.JSX.Element {
  const factLine = (facts ?? []).filter((fact) => fact.trim().length > 0).join(' · ');
  const hasImage = image !== undefined && image !== null && image.src.length > 0;

  const cells = (
    <>
      <span className="mp-line__media">
        {hasImage ? (
          <img
            src={image.src}
            alt={image.alt ?? ''}
            width={128}
            height={128}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="mp-card__plate" aria-hidden="true" />
        )}
      </span>

      <div className="mp-line__body">
        <p className="mp-line__kind">{kind}</p>
        <h3 className="mp-line__name">{name}</h3>
        {factLine.length === 0 ? null : <p className="mp-line__facts">{factLine}</p>}
      </div>

      {quantity === undefined ? null : (
        <p className="mp-line__qty">
          <span className="visually-hidden">Quantity </span>
          <span className="mp-line__qty-label" aria-hidden="true">
            Qty
          </span>
          <span>{quantity}</span>
        </p>
      )}

      <p className="mp-line__amount">
        <span className="visually-hidden">{currency} </span>
        {amount}
      </p>

      {href === undefined ? removeAction : null}
    </>
  );

  if (href !== undefined) {
    const classes = [
      'mp-line',
      'mp-line--linked',
      quantity === undefined ? 'mp-line--ledger' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <li className={classes}>
        <a className="mp-line__row" href={href}>
          {cells}
        </a>
      </li>
    );
  }

  return <li className="mp-line">{cells}</li>;
}

export interface CommerceLinesProps {
  /** The header's first column, e.g. "Piece". */
  readonly itemLabel: string;
  /** Named once, in the column header and in the phone caption. */
  readonly currency: string;
  readonly children: ReactNode;
}

/**
 * The list frame: the column header, the phone's single currency caption, and
 * the rows. The header is for the eye; each row carries its own text, so the
 * strip stays out of the accessibility tree rather than repeating it.
 */
export function CommerceLines({
  itemLabel,
  currency,
  children,
}: CommerceLinesProps): React.JSX.Element {
  return (
    <div className="mp-line-list">
      <div className="mp-line-head" aria-hidden="true">
        <span>{itemLabel}</span>
        <span className="num">Qty</span>
        <span className="num">Amount ({currency})</span>
        <span />
      </div>

      <p className="mp-line-currency">Amounts in {currency}.</p>

      <ul role="list">{children}</ul>
    </div>
  );
}

export interface SummaryRow {
  readonly label: string;
  /** A formatted number from `moneyCell`, or an honest sentence when unset. */
  readonly value: string;
  /** The row that closes the panel: ink, one step larger, one weight heavier. */
  readonly total?: boolean;
}

export interface SummaryPanelProps {
  readonly id: string;
  readonly title: string;
  readonly currency: string;
  readonly rows: readonly SummaryRow[];
  readonly note?: ReactNode;
  /** The panel's actions: at most one filled action per view. */
  readonly children?: ReactNode;
  /** Desktop keeps the panel beside the work; a phone reads it inline. */
  readonly sticky?: boolean;
}

export function SummaryPanel({
  id,
  title,
  currency,
  rows,
  note,
  children,
  sticky = false,
}: SummaryPanelProps): React.JSX.Element {
  return (
    <aside
      className={sticky ? 'mp-summary mp-summary--sticky' : 'mp-summary'}
      aria-labelledby={`${id}-title`}
      id={id}
    >
      <div>
        <h2 className="mp-summary__title" id={`${id}-title`}>
          {title}
        </h2>
        <p className="mp-summary__meta">Amounts in {currency}</p>
      </div>

      <dl className="mp-summary__rows">
        {rows.map((row) => (
          <div
            key={row.label}
            className={row.total === true ? 'mp-summary__row mp-summary__row--total' : 'mp-summary__row'}
          >
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      {note === undefined ? null : <p className="mp-summary__note">{note}</p>}
      {children === undefined ? null : <div className="mp-summary__actions">{children}</div>}
    </aside>
  );
}
