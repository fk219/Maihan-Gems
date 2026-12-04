import type { Metadata } from 'next';
import Link from 'next/link';

import { EditorialCard } from '@/components/system/EditorialCard';
import { EditorialShell } from '@/components/system/EditorialShell';
import { EmptyState } from '@/components/system/EmptyState';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getAllShowrooms } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

const salons = getAllShowrooms();
const cities = salons.map((salon) => salon.city);

export const metadata: Metadata = {
  title: 'Salons and private viewings | Maihan Gems',
  description:
    cities.length === 0
      ? 'Private viewing rooms, by appointment.'
      : `${cities.join(', ')}. Private viewings, by appointment.`,
  alternates: { canonical: `${SITE_URL}/showrooms` },
};

export default function ShowroomsIndexPage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Salons' }]}
      eyebrow="Salons"
      title="Rooms by appointment."
      description={
        cities.length === 0
          ? undefined
          : `${cities.join(', ')}. Viewings are arranged personally and confirmed by the house.`
      }
      meta={
        salons.length === 0 ? undefined : (
          <span>
            <strong>{salons.length}</strong> {salons.length === 1 ? 'salon' : 'salons'} on file
          </span>
        )
      }
      measure="wide"
      after={
        <section aria-labelledby="salons-request">
          <SectionHeader
            id="salons-request"
            title="Request a viewing."
            line="Name the salon and a preferred date. The house confirms a time by email, and no appointment is held until it does."
          />
          <ul className="mp-actions" role="list">
            <li>
              <Link className="mp-action mp-action--primary" href="/contact">
                Write to the house
              </Link>
            </li>
          </ul>
        </section>
      }
    >
      <section aria-labelledby="salons-index">
        <SectionHeader
          id="salons-index"
          title="Every salon on file"
          line="Each room holds stones on memo for a confirmed appointment."
        />

        {salons.length === 0 ? (
          <EmptyState title="Not yet published.">
            No salon has been published yet. Nothing was written to fill the gap.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {salons.map((salon) => (
              <li key={salon.slug}>
                <EditorialCard
                  href={`/showrooms/${salon.slug}`}
                  kind="Salon"
                  name={salon.name}
                  excerpt={salon.lede}
                  meta={salon.city}
                  action="See the salon"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </EditorialShell>
  );
}
