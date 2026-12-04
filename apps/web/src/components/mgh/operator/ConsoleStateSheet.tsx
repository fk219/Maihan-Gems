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
  Activity, BadgePercent, Bell, Building2, ChevronRight, ClipboardCheck, Gem, HelpCircle,
  LayoutDashboard, Mail, Menu, Package, PackageSearch, PlusCircle, Search, Settings, ShieldCheck,
  ShoppingCart, Sun, TrendingUp,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EmptyState } from '../../system/EmptyState.js';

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

const ADMIN_NAV: ReadonlyArray<{ head: string; items: ReadonlyArray<NavItem> }> = [
  {
    head: 'Shop',
    items: [
      { label: 'Overview', icon: LayoutDashboard, active: true },
      { label: 'Inventory', icon: PackageSearch },
      { label: 'Orders', icon: ShoppingCart },
      { label: 'Submissions', icon: ClipboardCheck },
      { label: 'Vendors', icon: Building2 },
      { label: 'Discounts', icon: BadgePercent },
      { label: 'Certificates', icon: ShieldCheck },
      { label: 'Leads', icon: Mail },
    ],
  },
  {
    head: 'Support',
    items: [
      { label: 'Settings', icon: Settings },
      { label: 'Help', icon: HelpCircle },
      { label: 'Audit log', icon: Activity },
    ],
  },
];

const VENDOR_NAV: ReadonlyArray<{ head: string; items: ReadonlyArray<NavItem> }> = [
  {
    head: 'Shop',
    items: [
      { label: 'Overview', icon: LayoutDashboard, active: true },
      { label: 'Sales', icon: TrendingUp },
      { label: 'My Submissions', icon: PackageSearch },
      { label: 'Live Inventory', icon: Package },
      { label: 'Add Product', icon: PlusCircle },
    ],
  },
  {
    head: 'Support',
    items: [{ label: 'Settings', icon: Settings }],
  },
];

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
  const nav = admin ? ADMIN_NAV : VENDOR_NAV;
  const kpis = admin ? ADMIN_KPIS : VENDOR_KPIS;
  const action = admin ? 'New partner' : 'Add product';
  const foot = admin ? 'Administrator' : 'V-AE-000';

  return (
    <div className="portal-shell console-sheet">
      <a className="portal-skip" href="#portal-content">Skip to console content</a>

      <span className="console-sheet__scrim" aria-hidden="true" />

      <aside id="portal-nav" className="portal-sidebar" aria-label="Main navigation">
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
