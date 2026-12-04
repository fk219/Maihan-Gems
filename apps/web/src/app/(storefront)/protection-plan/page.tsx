import type { Metadata } from 'next';
import Link from 'next/link';

import { EditorialShell } from '@/components/system/EditorialShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import { SITE_URL } from '@/lib/mgh/site-url';

/**
 * The three care items are the client-approved marketing copy the route
 * already carried (ported verbatim from the reference applet). No service
 * interval, exclusion or guarantee was added.
 */
const CARE = [
  {
    name: 'Annual prong and bezel seat check',
    body: 'Microscopic inspection of claw tips and under-gallery seats at our Geneva, New York, or London salons.',
  },
  {
    name: 'Mineral-safe cleaning protocol',
    body: 'Untreated corundum and spinel undergo calibrated steam and ultrasonic cleaning; oiled emeralds and cleavage-sensitive tanzanites are cleaned strictly by hand with non-solvent botanical solutions.',
  },
  {
    name: 'Complimentary first ring sizing',
    body: 'Within 90 days of delivery on all solitaire, bezel, and trilogy ring settings.',
  },
] as const;

export const metadata: Metadata = {
  title: 'The Maison care plan | Maihan Gems',
  description:
    'An annual seat check, mineral-safe cleaning and the first resizing, on every mounted piece the house makes.',
  alternates: { canonical: `${SITE_URL}/protection-plan` },
};

export default function ProtectionPlanPage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Protection plan' }]}
      eyebrow="Stewardship"
      title="The Maison care plan."
      description="What every mounted piece includes after it leaves the bench: an annual seat check, cleaning that suits the stone, and the first resizing."
      measure="wide"
      aside={
        <aside className="mp-aside" aria-labelledby="care-glance">
          <h2 className="mp-panel__title" id="care-glance">
            At a glance
          </h2>

          <dl className="mp-deflist">
            <div>
              <dt>Who it is for</dt>
              <dd>Every mounted piece the house makes.</dd>
            </div>
            <div>
              <dt>Where</dt>
              <dd>Geneva, New York and London salons.</dd>
            </div>
            <div>
              <dt>How to arrange it</dt>
              <dd>Write to the house. A service visit is confirmed by email.</dd>
            </div>
          </dl>

          <div className="mp-aside__action">
            <Link className="mp-action mp-action--primary" href="/contact">
              Arrange a service visit
            </Link>
          </div>
        </aside>
      }
    >
      <section aria-labelledby="care-items">
        <SectionHeader
          id="care-items"
          title="What every mounted piece includes."
          line="Care follows the piece after it is collected."
        />

        <ol className="mp-ledger mp-ledger--plain">
          {CARE.map((item) => (
            <li className="mp-ledger__row" key={item.name}>
              <h3 className="mp-ledger__name">{item.name}</h3>
              <p className="mp-ledger__body">{item.body}</p>
            </li>
          ))}
        </ol>

        <p className="mp-note">
          This plan applies to mounted pieces. Loose stones are governed by the{' '}
          <Link href="/policy/shipping-and-returns">delivery and returns policy</Link>.
        </p>
      </section>
    </EditorialShell>
  );
}
