import type { Metadata } from 'next';
import Link from 'next/link';

import { EditorialShell } from '@/components/system/EditorialShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import { SITE_URL } from '@/lib/mgh/site-url';

/**
 * The three terms are the client-approved marketing copy the route already
 * carried (ported verbatim from the reference applet). Only their casing and
 * their presentation changed: no rate, threshold, schedule or promise was
 * added, and no example payment or calculator was introduced.
 */
const TERMS = [
  {
    label: 'Term 01 · Bespoke bench',
    name: '50% / 50% commission split',
    body: 'For Design Your Own commissions: 50% deposit upon loose stone reservation and CAD approval; 50% balance upon completed Geneva assay hallmarking prior to dispatch.',
  },
  {
    label: 'Term 02 · Three-month vault hold',
    name: '0% APR three-tranche schedule',
    body: 'Three equal monthly wire tranches while the specimen remains insured in our Geneva vault. Dispatched immediately upon final tranche reconciliation.',
  },
  {
    label: 'Term 03 · Institutional memo',
    name: 'Private collector credit line',
    body: 'Available by application through our Geneva, New York, or London salons for acquisitions exceeding $15,000 USD.',
  },
] as const;

export const metadata: Metadata = {
  title: 'Vault financing and staged settlement | Maihan Gems',
  description:
    'An agreed schedule for a loose stone or a Geneva commission, settled in more than one payment.',
  alternates: { canonical: `${SITE_URL}/financing` },
};

export default function FinancingPage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Financing' }]}
      eyebrow="Client treasury"
      title="Vault financing and staged settlement."
      description="An agreed schedule for a loose stone or a Geneva commission, settled in more than one payment."
      measure="wide"
      aside={
        <aside className="mp-aside" aria-labelledby="financing-glance">
          <h2 className="mp-panel__title" id="financing-glance">
            At a glance
          </h2>

          <dl className="mp-deflist">
            <div>
              <dt>What this is</dt>
              <dd>A written schedule that settles one acquisition in more than one payment.</dd>
            </div>
            <div>
              <dt>Who it is for</dt>
              <dd>Clients acquiring a loose stone or commissioning a setting in Geneva.</dd>
            </div>
            <div>
              <dt>How it starts</dt>
              <dd>By application through the house.</dd>
            </div>
          </dl>

          <div className="mp-aside__action">
            <Link className="mp-action mp-action--primary" href="/contact">
              Arrange a conversation
            </Link>
          </div>
        </aside>
      }
    >
      <section aria-labelledby="financing-terms">
        <SectionHeader
          id="financing-terms"
          title="Three ways to settle."
          line="A commission split, a three-month hold, or a credit line by application."
        />

        <ol className="mp-ledger">
          {TERMS.map((term) => (
            <li className="mp-ledger__row" key={term.label}>
              <p className="mp-ledger__label">{term.label}</p>
              <h3 className="mp-ledger__name">{term.name}</h3>
              <p className="mp-ledger__body">{term.body}</p>
            </li>
          ))}
        </ol>

        <p className="mp-note">
          Schedules are agreed case by case. Nothing on this page is a quote. The{' '}
          <Link href="/policy/terms-of-service">terms of sale</Link> govern the contract.
        </p>
      </section>
    </EditorialShell>
  );
}
