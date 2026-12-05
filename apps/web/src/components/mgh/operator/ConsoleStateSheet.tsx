/**
 * apps/web/src/components/mgh/operator/ConsoleStateSheet.tsx
 *
 * The console's static state sheet. It renders the shared chrome and the
 * component set the two mounted consoles use, with sample values, so the
 * landing state can be measured at every width without a session, a database
 * or a single live data call. It is a design surface, not a console: no fetch,
 * no repository, no authorisation, nothing that writes.
 *
 * The mounted consoles remain the source of truth for behaviour. This sheet
 * exists because `/admin/**` and `/vendor/**` redirect without a session, so
 * the only way to see the chrome in CI is to render the same classes on a
 * noindex route.
 *
 * Server-compatible: no state, no effects, no handlers.
 */
import {
  Bell, Building2, ChevronRight, Gem, Menu, PlusCircle, Search, Sun,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EmptyState } from '../../system/EmptyState.js';
import { ADMIN_NAV } from './admin-nav.js';
import { VENDOR_NAV } from './vendor-nav.js';

export type ConsoleSheetPortal = 'admin' | 'vendor';

interface NavItem {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly active?: boolean;
}

interface Kpi {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

interface Row {
  readonly ref: string;
  readonly name: string;
  readonly kind: string;
  readonly status: string;
  readonly tone: 'active' | 'pending' | 'sold' | 'draft';
  readonly stock: string;
  readonly price: string;
}

const ADMIN_NAV_SHEET: ReadonlyArray<{ head: string; items: ReadonlyArray<NavItem> }> = ADMIN_NAV.map(
  (group) => ({
    head: group.head,
    items: group.items.map((item) => ({
      label: item.label,
      icon: item.icon,
      active: item.id === 'overview',
    })),
  }),
);

const VENDOR_NAV_SHEET: ReadonlyArray<{ head: string; items: ReadonlyArray<NavItem> }> = VENDOR_NAV.map(
  (group) => ({
    head: group.head,
    items: group.items.map((item) => ({
      label: item.label,
      icon: item.icon,
      active: item.id === 'overview',
    })),
  }),
);

const ADMIN_KPIS: ReadonlyArray<Kpi> = [
  { label: 'Pieces listed', value: '1,248', note: '+12 this week' },
  { label: 'Awaiting review', value: '12', note: 'Across 6 partners' },
  { label: 'Settled revenue', value: '$48,200', note: '+4.2% vs last week' },
  { label: 'Active partners', value: '36', note: '3 pending onboarding' },
];

const VENDOR_KPIS: ReadonlyArray<Kpi> = [
  { label: 'Pieces listed', value: '84', note: '6 awaiting review' },
  { label: 'Average price', value: '$1,240', note: 'Across priced pieces' },
  { label: 'On request', value: '9', note: 'No price on file' },
  { label: 'Settled revenue', value: '$12,600', note: '+2.1% vs last week' },
];

const ROWS: ReadonlyArray<Row> = [
  { ref: 'MG-S-0001', name: 'Sample sapphire', kind: 'Loose stone', status: 'Active', tone: 'active', stock: '1', price: '$1,200' },
  { ref: 'MG-S-0002', name: 'Sample tanzanite', kind: 'Loose stone', status: 'Draft', tone: 'draft', stock: '2', price: '$860' },
  { ref: 'MG-P-0003', name: 'Sample pair', kind: 'Matched pair', status: 'Reserved', tone: 'pending', stock: '1', price: '$2,400' },
  { ref: 'MG-J-0004', name: 'Sample ring', kind: 'Setting', status: 'Active', tone: 'active', stock: '3', price: '$980' },
  { ref: 'MG-J-0005', name: 'Sample pendant', kind: 'Ready-made', status: 'Sold', tone: 'sold', stock: '0', price: '$1,450' },
  { ref: 'MG-S-0006', name: 'Sample emerald', kind: 'Loose stone', status: 'Archived', tone: 'draft', stock: '0', price: '$3,100' },
];

const TONE_CLASS: Record<Row['tone'], string> = {
  active: 'portal-badge portal-badge--active',
  pending: 'portal-badge portal-badge--pending',
  sold: 'portal-badge portal-badge--sold',
  draft: 'portal-badge portal-badge--draft',
};

export function ConsoleStateSheet({ portal }: { readonly portal: ConsoleSheetPortal }): React.JSX.Element {
  const admin = portal === 'admin';
  const name = admin ? 'Maihan Gems' : 'Sample Atelier';
  const eyebrow = admin ? 'Operations' : 'Partners';
  const nav = admin ? ADMIN_NAV_SHEET : VENDOR_NAV_SHEET;
  const kpis = admin ? ADMIN_KPIS : VENDOR_KPIS;
  const action = admin ? 'New partner' : 'Add product';
  const foot = admin ? 'Administrator' : 'V-AE-000';

  return (
    <div className="portal-shell console-sheet">
      <a className="portal-skip" href="#portal-content">Skip to console content</a>

      <span className="console-sheet__scrim" aria-hidden="true" />

      {/* The rail is a scroll container once the console has this many
          destinations. The sheet's rows are inert spans, so the container
          itself takes focus to stay keyboard-scrollable (axe
          scrollable-region-focusable); the mounted console's rows are buttons
          and already satisfy it. */}
      <aside id="portal-nav" className="portal-sidebar" aria-label="Main navigation" tabIndex={0}>
        <div className="portal-brand">
          <span className="portal-brand__logo">
            <span className="portal-brand__mark"><Gem aria-hidden="true" /></span>
            <span className="portal-brand__text">
              <span className="portal-brand__name">{name}</span>
              <span className="portal-brand__eyebrow">{eyebrow}</span>
            </span>
          </span>
          <span className="portal-brand__collapse" aria-hidden="true" />
        </div>

        <nav className="portal-nav">
          {nav.map((group) => (
            <div key={group.head}>
              <p className="portal-nav__head">{group.head}</p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    className={`portal-nav__item ${item.active === true ? 'is-active' : ''}`}
                    aria-current={item.active === true ? 'page' : undefined}
                  >
                    <Icon aria-hidden="true" />
                    <span className="portal-nav__label">{item.label}</span>
                    {item.label === 'Submissions' || item.label === 'My Submissions' ? (
                      <span className="portal-nav__count portal-nav__count--warn">12</span>
                    ) : null}
                  </span>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="portal-sidebar__footer">
          <div className="portal-user">
            <span className="portal-sidebar__me">
              <span className="portal-avatar">{admin ? 'AD' : 'SA'}</span>
              <span className="portal-sidebar__me-text">
                <b>{name}</b>
                <small>{foot}</small>
              </span>
            </span>
          </div>
        </div>
      </aside>

      <main className="portal-main" id="portal-content">
        <header className="portal-top">
          <div className="portal-top__left">
            <span className="portal-menu-btn" aria-hidden="true"><Menu /></span>
            <div className="portal-top__where">
              <span>Shop</span>
              <ChevronRight className="portal-top__sep" aria-hidden="true" />
              <b>Overview</b>
            </div>
          </div>

          <span className="portal-top__search">
            <Search aria-hidden="true" />
            <span>Search orders, gems, partners…</span>
            <kbd className="portal-top__kbd">Ctrl K</kbd>
          </span>

          <div className="portal-top__tools">
            <span className="portal-chip">
              <Building2 aria-hidden="true" />
              <span>{admin ? 'Full platform' : 'Atelier'}</span>
            </span>
            <span className="portal-chip portal-chip--live">
              <i className="portal-live-dot" aria-hidden="true" />
              <span>09:41</span>
            </span>
            <span className="portal-notifications">
              <span className="portal-icon-btn" aria-hidden="true"><Bell /></span>
            </span>
            <span className="portal-icon-btn" aria-hidden="true"><Sun /></span>
            <span className="portal-btn portal-btn--gold">
              <PlusCircle aria-hidden="true" />
              <span>{action}</span>
            </span>
          </div>
        </header>

        <div className="portal-section">
          <div className="portal-greeting">
            <div>
              <p className="portal-kicker">{admin ? 'Console' : 'Partner portal'}</p>
              <h1 className="portal-greeting__title">Good morning, {admin ? 'Admin' : 'Atelier'}</h1>
              <p className="portal-greeting__sub">
                Friday 5 December · 12 orders in motion · <b>3 awaiting payment</b>
              </p>
            </div>
            <div className="portal-greeting__actions">
              <span className="portal-btn portal-btn--ghost">Review submissions</span>
              <span className="portal-btn portal-btn--gold">{action}</span>
            </div>
          </div>

          <div className="portal-grid--stats">
            {kpis.map((kpi) => (
              <div className="portal-card portal-stat" key={kpi.label}>
                <span className="portal-stat__label">{kpi.label}</span>
                <span className="portal-stat__value">{kpi.value}</span>
                <span className="portal-stat__meta">{kpi.note}</span>
              </div>
            ))}
          </div>

          <div className="portal-inline console-sheet__filters">
            <span className="console-sheet__field">
              <Search aria-hidden="true" className="console-sheet__search-icon" />
              <span className="portal-input portal-input--search">Search by name or reference…</span>
            </span>
            <span className="portal-select portal-select--sm console-sheet__select">All statuses</span>
            <span className="portal-btn portal-btn--ghost">Export CSV</span>
          </div>

          <div className="portal-card portal-table-wrap" role="region" aria-label="Sample catalogue records" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">Sample catalogue records</caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Item</th>
                  <th scope="col">Reference</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Stock</th>
                  <th scope="col" className="num">Price</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.ref}>
                    <td data-sticky><span className="strong">{row.name}</span></td>
                    <td className="mono">{row.ref}</td>
                    <td>{row.kind}</td>
                    <td><span className={TONE_CLASS[row.tone]}>{row.status}</span></td>
                    <td className="num">{row.stock}</td>
                    <td className="num strong">{row.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="portal-grid--mid">
            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Record a review note</h2>
                  <p className="portal-card__sub">The form primitives, at console density.</p>
                </div>
              </header>
              <div className="console-sheet__form">
                <label className="portal-label" htmlFor="sheet-ref">Reference</label>
                <input id="sheet-ref" className="portal-input" defaultValue="MG-S-0001" />
                <label className="portal-label" htmlFor="sheet-status">Status</label>
                <select id="sheet-status" className="portal-select" defaultValue="ACTIVE">
                  <option>ACTIVE</option>
                  <option>DRAFT</option>
                  <option>ARCHIVED</option>
                </select>
                <label className="portal-label" htmlFor="sheet-note">Reviewer note</label>
                <textarea id="sheet-note" className="portal-textarea" rows={3} defaultValue="Sample note for the state sheet." />
                <p className="portal-notice">Sample notice. A failed request would read here.</p>
                <div className="portal-inline">
                  <span className="portal-btn portal-btn--gold">Save note</span>
                  <span className="portal-btn portal-btn--ghost">Cancel</span>
                </div>
              </div>
            </section>

            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Empty and loading states</h2>
                  <p className="portal-card__sub">The shared EmptyState, and the reserved row box.</p>
                </div>
              </header>
              <EmptyState title="No items match">
                <p>Try a different search or status filter.</p>
              </EmptyState>
              <div className="console-sheet__bones" aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <span className="console-sheet__bone" key={index} />
                ))}
              </div>
            </section>
          </div>

          <div className="console-sheet__screens">
            {admin ? (
              <>
            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Conflicts</h2>
                  <p className="portal-card__sub">Both sides, kept verbatim, decided once.</p>
                </div>
                <span className="portal-badge portal-badge--pending">Open</span>
              </header>

              <div className="console-compare">
                <div className="console-compare__side">
                  <p className="portal-label">Side A</p>
                  <p className="console-value">Sample value from the first source</p>
                  <span className="console-link">Open source A</span>
                </div>
                <div className="console-compare__side">
                  <p className="portal-label">Side B</p>
                  <p className="console-value">Sample value from the second source</p>
                  <span className="console-link">Open source B</span>
                </div>
              </div>

              <div className="console-form">
                <div>
                  <label className="portal-label" htmlFor="sheet-conflict-resolution">Resolution</label>
                  <input
                    id="sheet-conflict-resolution"
                    className="portal-input"
                    placeholder="The value the canonical record will hold"
                  />
                </div>
                <div className="console-form__row">
                  <span className="portal-btn portal-btn--ghost portal-btn--sm">Use side A</span>
                  <span className="portal-btn portal-btn--ghost portal-btn--sm">Use side B</span>
                  <span className="portal-btn portal-btn--gold portal-btn--sm">Resolve once</span>
                </div>
              </div>

              <div className="portal-table-wrap" role="region" aria-label="Sample conflict queue" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample conflict queue</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Entity</th>
                      <th scope="col">Field</th>
                      <th scope="col">State</th>
                      <th scope="col">Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-sticky><span className="strong">Sample stone ref</span><span className="dim">gemstone</span></td>
                      <td className="mono">weight_ct</td>
                      <td><span className="portal-badge portal-badge--pending">Open</span></td>
                      <td><span className="portal-btn portal-btn--ghost portal-btn--sm">Read both sides</span></td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample stone ref</span><span className="dim">gemstone</span></td>
                      <td className="mono">origin</td>
                      <td><span className="portal-badge portal-badge--active">Resolved</span></td>
                      <td><span className="portal-btn portal-btn--ghost portal-btn--sm">Read decision</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Derived identities</h2>
                  <p className="portal-card__sub">A review decision, never a source SKU.</p>
                </div>
                <span className="portal-badge portal-badge--pending">Awaiting review</span>
              </header>

              <div className="portal-table-wrap" role="region" aria-label="Sample derived identities" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample derived identities</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Piece</th>
                      <th scope="col">Derived SKU</th>
                      <th scope="col">Evidence</th>
                      <th scope="col">Review</th>
                      <th scope="col">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-sticky><span className="strong">Sample pendant</span><span className="dim">sample-pendant</span></td>
                      <td className="mono">MG-DYO-0001</td>
                      <td><span className="portal-badge portal-badge--draft">Inferred</span></td>
                      <td><span className="portal-badge portal-badge--pending">Unreviewed</span></td>
                      <td>Sample note</td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample ring</span><span className="dim">sample-ring</span></td>
                      <td className="mono">MG-DYO-0002</td>
                      <td><span className="portal-badge portal-badge--draft">Inferred</span></td>
                      <td><span className="portal-badge portal-badge--active">Approved</span></td>
                      <td>Attributes stay null</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="console-form">
                <div>
                  <label className="portal-label" htmlFor="sheet-identity-note">Note or rejection reason</label>
                  <textarea
                    id="sheet-identity-note"
                    className="portal-textarea"
                    rows={2}
                    placeholder="A rejection requires a reason."
                  />
                </div>
                <div className="console-form__row">
                  <span className="portal-btn portal-btn--gold portal-btn--sm">Approve identity</span>
                  <span className="portal-btn portal-btn--danger portal-btn--sm">Reject identity</span>
                </div>
              </div>
            </section>

            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Pages</h2>
                  <p className="portal-card__sub">Draft, review, publish, archive.</p>
                </div>
                <span className="portal-btn portal-btn--gold portal-btn--sm">New page</span>
              </header>

              <div className="portal-table-wrap" role="region" aria-label="Sample CMS pages" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample CMS pages</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Page</th>
                      <th scope="col">Kind</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num">Version</th>
                      <th scope="col">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-sticky><span className="strong">Sample buying guide</span></td>
                      <td>Buying guide</td>
                      <td><span className="portal-badge portal-badge--draft">Draft</span></td>
                      <td className="num">3</td>
                      <td><span className="portal-btn portal-btn--ghost portal-btn--sm">Open</span></td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample care page</span></td>
                      <td>Static</td>
                      <td><span className="portal-badge portal-badge--active">Published</span></td>
                      <td className="num">1</td>
                      <td><span className="portal-btn portal-btn--ghost portal-btn--sm">Open</span></td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample policy page</span></td>
                      <td>Policy</td>
                      <td><span className="portal-badge portal-badge--sold">Archived</span></td>
                      <td className="num">4</td>
                      <td><span className="portal-btn portal-btn--ghost portal-btn--sm">Open</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="console-form__row">
                <span className="portal-btn portal-btn--ghost">Submit revision 3 for review</span>
                <span className="portal-btn portal-btn--gold">Publish approved revision</span>
                <span className="portal-btn portal-btn--danger">Archive page</span>
              </div>
            </section>

            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Certificate review</h2>
                  <p className="portal-card__sub">Anomalies first, then the least confident field.</p>
                </div>
                <span className="portal-badge portal-badge--pending">3 awaiting</span>
              </header>

              <div className="portal-table-wrap" role="region" aria-label="Sample certificate queue" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample certificate queue</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Certificate</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num">Overall</th>
                      <th scope="col" className="num">Lowest</th>
                      <th scope="col" className="num">Anomalies</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-sticky><span className="strong">Sample laboratory</span><span className="dim">Sample number</span></td>
                      <td><span className="portal-badge portal-badge--pending">Extracted</span></td>
                      <td className="num">91%</td>
                      <td className="num">58%</td>
                      <td className="num">1 error · 0 warning</td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample laboratory</span><span className="dim">Sample number</span></td>
                      <td><span className="portal-badge portal-badge--active">Cross-checked</span></td>
                      <td className="num">96%</td>
                      <td className="num">93%</td>
                      <td className="num">0 error · 1 warning</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="console-sheet__caption">Per-field confidence</p>
              <div className="portal-table-wrap" role="region" aria-label="Sample per-field confidence" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample per-field confidence</caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Value</th>
                      <th scope="col">Confidence</th>
                      <th scope="col">Band</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="mono">lab_name</td>
                      <td>Sample laboratory</td>
                      <td className="num">98%</td>
                      <td><span className="portal-badge portal-badge--active">High</span></td>
                    </tr>
                    <tr>
                      <td className="mono">weight_ct</td>
                      <td>1.42</td>
                      <td className="num">58%</td>
                      <td><span className="portal-badge portal-badge--pending">Low</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="portal-card portal-card--pad">
              <header className="portal-card__head">
                <div>
                  <h2 className="portal-card__title">Migration</h2>
                  <p className="portal-card__sub">Batches, counts and their open conflicts.</p>
                </div>
                <span className="portal-badge portal-badge--active">Completed</span>
              </header>

              <div className="portal-table-wrap" role="region" aria-label="Sample import batches" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">Sample import batches</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Batch</th>
                      <th scope="col" className="num">Accepted</th>
                      <th scope="col" className="num">Quarantined</th>
                      <th scope="col" className="num">Conflicts</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-sticky><span className="strong">Sample batch 01</span><span className="dim">Sample source · 1,024 staged</span></td>
                      <td className="num">982</td>
                      <td className="num">11</td>
                      <td className="num">31 open · 44 total</td>
                    </tr>
                    <tr>
                      <td data-sticky><span className="strong">Sample batch 02</span><span className="dim">Sample source · 2,240 staged</span></td>
                      <td className="num">2,198</td>
                      <td className="num">6</td>
                      <td className="num">12 open · 12 total</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="console-form__row">
                <span className="portal-btn portal-btn--ghost portal-btn--sm">Open conflicts</span>
              </div>
            </section>
              </>
            ) : (
              <>
                <section className="portal-card portal-card--pad">
                  <header className="portal-card__head">
                    <div>
                      <h2 className="portal-card__title">Orders</h2>
                      <p className="portal-card__sub">Your share of one order, with commission and payable.</p>
                    </div>
                    <span className="portal-badge portal-badge--active">2 allocations</span>
                  </header>

                  <div className="portal-table-wrap" role="region" aria-label="Sample vendor allocations" tabIndex={0}>
                    <table className="portal-table">
                      <caption className="visually-hidden">Sample vendor allocations</caption>
                      <thead>
                        <tr>
                          <th scope="col" data-sticky>Order</th>
                          <th scope="col">Date</th>
                          <th scope="col">Items</th>
                          <th scope="col" className="num">Subtotal</th>
                          <th scope="col" className="num">Commission</th>
                          <th scope="col" className="num">Payable</th>
                          <th scope="col">State</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td data-sticky><span className="strong">MG-2411</span><span className="dim">Allocation 0a1b2c3d</span></td>
                          <td>02 Feb 2026<span className="dim">Placed</span></td>
                          <td><span className="dim">Not recorded</span></td>
                          <td className="num">$2,000.00</td>
                          <td className="num">-$300.00</td>
                          <td className="num strong">$1,700.00</td>
                          <td><span className="portal-badge portal-badge--pending">Pending</span><span className="dim">Order Paid</span></td>
                        </tr>
                        <tr>
                          <td data-sticky><span className="strong">MG-2440</span><span className="dim">Allocation 4e5f6071</span></td>
                          <td>12 Feb 2026<span className="dim">Placed</span></td>
                          <td><span className="dim">Not recorded</span></td>
                          <td className="num">$2,400.00</td>
                          <td className="num">-$360.00</td>
                          <td className="num strong">$2,040.00</td>
                          <td><span className="portal-badge portal-badge--active">Released</span><span className="dim">Order Fulfilled</span></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="portal-card__sub">
                    An allocation records money and state, not line items. The item count reads Not
                    recorded and there is no per-allocation detail view.
                  </p>
                </section>

                <section className="portal-card portal-card--pad">
                  <header className="portal-card__head">
                    <div>
                      <h2 className="portal-card__title">Statement</h2>
                      <p className="portal-card__sub">Every ledger entry, with the balance after it.</p>
                    </div>
                    <span className="portal-btn portal-btn--ghost portal-btn--sm">Refresh</span>
                  </header>

                  <div className="portal-grid--stats">
                    <div className="portal-card portal-stat">
                      <span className="portal-stat__label">Total earned</span>
                      <span className="portal-stat__value">$4,200.00</span>
                      <span className="portal-stat__meta">Sum of 2 sale entries</span>
                    </div>
                    <div className="portal-card portal-stat">
                      <span className="portal-stat__label">Total paid</span>
                      <span className="portal-stat__value">$3,000.00</span>
                      <span className="portal-stat__meta">Sum of 1 payout entry, shown as a debit</span>
                    </div>
                    <div className="portal-card portal-stat">
                      <span className="portal-stat__label">Balance</span>
                      <span className="portal-stat__value">$570.00</span>
                      <span className="portal-stat__meta">Closing balance across the whole ledger</span>
                    </div>
                    <div className="portal-card portal-stat">
                      <span className="portal-stat__label">Net movement</span>
                      <span className="portal-stat__value">$570.00</span>
                      <span className="portal-stat__meta">Every entry type, as the API reported it</span>
                    </div>
                  </div>

                  <div className="portal-table-wrap" role="region" aria-label="Sample ledger statement" tabIndex={0}>
                    <table className="portal-table">
                      <caption className="visually-hidden">Sample ledger statement</caption>
                      <thead>
                        <tr>
                          <th scope="col" data-sticky>Date</th>
                          <th scope="col">Entry</th>
                          <th scope="col" className="num">Amount</th>
                          <th scope="col" className="num">Balance</th>
                          <th scope="col">Reference</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td data-sticky>02 Feb 2026</td>
                          <td><span className="portal-badge portal-badge--active">Sale</span></td>
                          <td className="num strong">$1,800.00</td>
                          <td className="num">$1,800.00</td>
                          <td><span className="mono">sale-2411</span></td>
                        </tr>
                        <tr>
                          <td data-sticky>02 Feb 2026</td>
                          <td><span className="portal-badge portal-badge--pending">Commission</span></td>
                          <td className="num strong">-$270.00</td>
                          <td className="num">$1,530.00</td>
                          <td><span className="mono">comm-2411</span></td>
                        </tr>
                        <tr>
                          <td data-sticky>12 Feb 2026</td>
                          <td><span className="portal-badge portal-badge--active">Sale</span></td>
                          <td className="num strong">$2,400.00</td>
                          <td className="num">$3,930.00</td>
                          <td><span className="mono">sale-2440</span></td>
                        </tr>
                        <tr>
                          <td data-sticky>12 Feb 2026</td>
                          <td><span className="portal-badge portal-badge--pending">Commission</span></td>
                          <td className="num strong">-$360.00</td>
                          <td className="num">$3,570.00</td>
                          <td><span className="mono">comm-2440</span></td>
                        </tr>
                        <tr>
                          <td data-sticky>20 Feb 2026</td>
                          <td><span className="portal-badge portal-badge--sold">Payout</span></td>
                          <td className="num strong">-$3,000.00</td>
                          <td className="num">$570.00</td>
                          <td><span className="mono">PO-0091</span></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="portal-card__sub">
                    Payouts are arranged by the house. This screen reports the ledger and never
                    initiates a payout.
                  </p>
                </section>
              </>
            )}
          </div>

          <p className="console-sheet__notice">
            Design state sheet. Sample values. This route renders no live data and requires no session.
          </p>
        </div>

        <footer className="portal-foot">
          <b>Maihan Gems</b> · {admin ? 'Operations console' : 'Partner portal'} · sample sheet
        </footer>
      </main>
    </div>
  );
}
