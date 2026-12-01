import type { Metadata } from 'next';

import { ComparePageClient } from '@/components/mgh/catalog/ComparePageClient';
import { ClientSurface } from '@/components/mgh/providers/ClientSurface';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Compare | Maihan Gems',
  description: 'Side-by-side specification table for vault pieces.',
  alternates: { canonical: `${SITE_URL}/compare` },
  robots: { index: false, follow: false },
};

export default function ComparePage() {
  return (
    <ClientSurface>
      <PageShell>
        <PageMasthead
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Compare' }]}
          eyebrow="Gemological analysis"
          title="Compare"
          description="Carat, origin, cut and price, read as one dossier."
        />
        <ComparePageClient />
      </PageShell>
    </ClientSurface>
  );
}
