import type { Metadata } from 'next';
import Link from 'next/link';

import { NextReading } from '@/components/editorial/NextReading';
import { NotPublished } from '@/components/editorial/NotPublished';
import { EditorialShell } from '@/components/system/EditorialShell';
import { Prose } from '@/components/system/Prose';
import { getAllShowrooms, getShowroomBySlug } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

interface ShowroomLeafProps {
  readonly params: Promise<{ showroomSlug: string }>;
}

export async function generateMetadata({ params }: ShowroomLeafProps): Promise<Metadata> {
  const { showroomSlug } = await params;
  const salon = getShowroomBySlug(showroomSlug);

  if (salon === null) {
    return {
      title: 'Not yet published | Maihan Gems',
      robots: { index: false, follow: true },
    };
  }

  return {
    title: `${salon.name} | Maihan Gems`,
    description: salon.lede,
    alternates: { canonical: `${SITE_URL}/showrooms/${salon.slug}` },
  };
}

export default async function ShowroomPage({ params }: ShowroomLeafProps) {
  const { showroomSlug } = await params;
  const salon = getShowroomBySlug(showroomSlug);

  if (salon === null) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Salons', href: '/showrooms' }, { label: 'Not yet published' }]}
        eyebrow="Salons"
        title="Not yet published."
        measure="narrow"
      >
        <NotPublished
          title="No salon at this address."
          parentHref="/showrooms"
          parentLabel="See every salon"
        />
      </EditorialShell>
    );
  }

  const others = getAllShowrooms().filter((entry) => entry.slug !== salon.slug);

  return (
    <EditorialShell
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Salons', href: '/showrooms' },
        { label: salon.name },
      ]}
      eyebrow="Salon"
      title={salon.name}
      description={salon.lede}
      meta={<span>{salon.city}</span>}
      measure="wide"
      aside={
        <aside className="mp-aside" aria-labelledby="salon-visit">
          <h2 className="mp-panel__title" id="salon-visit">
            Visit
          </h2>
          <address className="mp-note">{salon.address}</address>
          <dl className="mp-deflist">
            <div>
              <dt>Hours</dt>
              <dd>{salon.hours}</dd>
            </div>
          </dl>
          <div className="mp-aside__action">
            <Link className="mp-action mp-action--primary" href="/contact">
              Request a viewing
            </Link>
          </div>
        </aside>
      }
      after={
        others.length === 0 ? undefined : (
          <NextReading
            id="salon-next"
            title="Other salons"
            links={others.map((entry) => ({
              label: entry.name,
              href: `/showrooms/${entry.slug}`,
              meta: entry.city,
            }))}
          />
        )
      }
    >
      <Prose lead={salon.description}>
        <h2>In the salon</h2>
        <ul>
          {salon.vaultCapabilities.map((capability) => (
            <li key={capability}>{capability}</li>
          ))}
        </ul>

        <h2>Before you come</h2>
        <p>{salon.securityProtocol}</p>
      </Prose>
    </EditorialShell>
  );
}
