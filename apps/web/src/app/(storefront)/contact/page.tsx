import type { Metadata } from 'next';
import Link from 'next/link';

import { ContactForm } from '@/components/editorial/ContactForm';
import { EditorialShell } from '@/components/system/EditorialShell';
import { ORGANIZATION_EVIDENCE } from '@/lib/jsonld';
import { SITE_URL } from '@/lib/mgh/site-url';

const identity = ORGANIZATION_EVIDENCE;
const dialable = identity.telephone.replace(/[^+\d]/g, '');

export const metadata: Metadata = {
  title: 'Contact the house | Maihan Gems',
  description: 'Private viewings, commissions and questions about a stone. The house replies by email.',
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ salon?: string; sku?: string }>;
}) {
  const sp = await searchParams;

  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Contact' }]}
      eyebrow="Private client services"
      title="Contact the house."
      description="Viewings, commissions and questions about a stone. The house replies by email."
      measure="wide"
      aside={
        <aside className="mp-aside" aria-labelledby="contact-house">
          <h2 className="mp-panel__title" id="contact-house">
            The house
          </h2>

          <address className="mp-note">
            {identity.streetAddress}
            <br />
            {identity.addressLocality}, {identity.addressRegion} {identity.postalCode}
            <br />
            <a href={`tel:${dialable}`}>{identity.telephone}</a>
          </address>

          <p className="mp-note">
            Viewings are by appointment, in Geneva, New York or London. The house confirms a time by
            email.
          </p>

          <div className="mp-aside__action">
            <Link className="mp-action" href="/showrooms">
              See the three salons
            </Link>
          </div>
        </aside>
      }
    >
      <div className="mp-panel mp-panel--form">
        <h2 className="mp-panel__title">Send a request</h2>
        <ContactForm initialSalon={sp.salon} initialSku={sp.sku} />
      </div>

      <p className="mp-note">
        For an order already placed, <Link href="/account">your account</Link> holds its status and
        the quickest route to the house.
      </p>
    </EditorialShell>
  );
}
