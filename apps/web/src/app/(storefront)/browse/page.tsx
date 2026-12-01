import type { Metadata } from 'next';
import Link from 'next/link';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getBrowseCatalogGemstones } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Browse Loose Gemstones | Maihan Gems',
  description: 'Browse natural loose gemstones by gem type, colour, shape, treatment and price.',
  alternates: {
    canonical: `${SITE_URL}/browse`,
  },
};

export default async function BrowsePage() {
  const stones = await getBrowseCatalogGemstones();

  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Loose gemstones' }]}
        eyebrow="The vault"
        title="Loose gemstones."
        description="Every natural loose stone this view loaded, filterable by variety, colour, shape, treatment and budget. The counts below are the records on the page, not a catalogue total."
        action={
          <Link href="/gemstones" className="mp-action">
            Browse by family
          </Link>
        }
        meta={
          <>
            <span>
              <strong>{stones.length}</strong> loose stones on this view
            </span>
          </>
        }
      />

      <section aria-labelledby="mp-vault-title">
        <SectionHeader
          id="mp-vault-title"
          title="Filter the vault"
          line="Filters narrow the loaded records. A record the catalogue does not carry never appears as a placeholder."
        />

        <CollectionExplorer initialItems={stones} loadMore />
      </section>
    </PageShell>
  );
}
