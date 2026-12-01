import type { Metadata } from 'next';

import { FavoritesPageClient } from '@/components/mgh/catalog/FavoritesPageClient';
import { ClientSurface } from '@/components/mgh/providers/ClientSurface';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Favourites | Maihan Gems',
  description: 'Saved stones, pairs and mountings from the private vault.',
  alternates: { canonical: `${SITE_URL}/favorites` },
  robots: { index: false, follow: false },
};

export default function FavoritesPage() {
  return (
    <ClientSurface>
      <PageShell>
        <PageMasthead
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Favourites' }]}
          eyebrow="Client portfolio"
          title="Favourites"
          description="A private shortlist of the pieces you are watching. It is kept on this device."
        />
        <FavoritesPageClient />
      </PageShell>
    </ClientSurface>
  );
}
