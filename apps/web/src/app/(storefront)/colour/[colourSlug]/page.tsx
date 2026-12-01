import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { getCatalogColourCollection } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ colourSlug: string }>;
}): Promise<Metadata> {
  const { colourSlug } = await params;
  const colour = await getCatalogColourCollection(colourSlug);
  if (!colour) {
    return {
      title: 'Colour Collection Not Found',
      description: 'The requested spectral hue collection does not exist.',
    };
  }
  return {
    title: `${colour.meta.name} Gemstones Collection`,
    description: colour.meta.lede,
    alternates: {
      canonical: `${SITE_URL}/colour/${colour.meta.slug}`,
    },
  };
}

export default async function ColourCollectionPage({
  params,
}: {
  params: Promise<{ colourSlug: string }>;
}) {
  const { colourSlug } = await params;
  const colour = await getCatalogColourCollection(colourSlug);
  if (!colour) {
    notFound();
  }

  return (
    <PageShell>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Varieties', href: '/varieties' },
          { label: colour.meta.name },
        ]}
        eyebrow="Spectral hue"
        title={colour.meta.name}
        description={colour.meta.lede}
        meta={
          <>
            {colour.meta.hex === null ? null : (
              <span>
                <span className="mp-swatch" style={{ backgroundColor: colour.meta.hex }} aria-hidden="true" />
                Recorded hue
              </span>
            )}
            <span>
              <strong>{colour.stones.length}</strong> {colour.stones.length === 1 ? 'record' : 'records'}
            </span>
          </>
        }
      />

      <CollectionExplorer initialItems={colour.stones} lockedColourSlug={colour.meta.slug} />
    </PageShell>
  );
}
