import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { COLOUR_PLATE } from '@/lib/mgh/illustrative';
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

  const plate =
    COLOUR_PLATE[colour.meta.slug] ??
    colour.stones.find((stone) => stone.images.length > 0)?.images[0];

  return (
    <PageShell editorial>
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

      {plate === undefined ? null : (
        <EditorialBand
          bleed
          id="ed-colour-page-band"
          kicker="The hue"
          title={`${colour.meta.name}, as the records carry it.`}
          text={
            <p>
              The hue is a field on the record. Filtering by it returns the stones whose recorded
              hue matches, not a curated edit.
            </p>
          }
          note="Illustrative photograph."
          image={{
            src: plate,
            alt: `An illustrative photograph of a ${colour.meta.name} stone`,
          }}
        />
      )}

      <CollectionExplorer initialItems={colour.stones} lockedColourSlug={colour.meta.slug} />
    </PageShell>
  );
}
