import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import {
  getCatalogColourCollection,
  getCatalogGemstoneBySlugOrId,
  getCatalogVarietyCollection,
} from '@/lib/mgh/adapters/catalog';
import { redirectToCanonicalProduct } from '@/lib/canonical-product-route';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ varietySlug: string }>;
}): Promise<Metadata> {
  const { varietySlug } = await params;
  const variety = await getCatalogVarietyCollection(varietySlug);
  if (variety) {
    return {
      title: `${variety.meta.name} Loose Gemstones`,
      description: variety.meta.lede,
      alternates: { canonical: `${SITE_URL}/${variety.meta.slug}` },
    };
  }
  const colour = await getCatalogColourCollection(varietySlug);
  if (colour) {
    return {
      title: `${colour.meta.name} Gemstones Collection`,
      description: colour.meta.lede,
      alternates: { canonical: `${SITE_URL}/${colour.meta.slug}` },
    };
  }
  const stone = await getCatalogGemstoneBySlugOrId(varietySlug);
  if (stone) {
    return {
      title: `${stone.name} (${stone.sku})`,
      description: stone.lede,
      alternates: { canonical: `${SITE_URL}/products/${stone.slug}` },
    };
  }
  // Soft-404 fix: throwing here (metadata phase) yields a true 404 status —
  // the body-phase notFound() fired too late, after the shell had streamed.
  notFound();
}

export default async function RootVarietyCatchAllPage({
  params,
}: {
  params: Promise<{ varietySlug: string }>;
}) {
  const { varietySlug } = await params;

  const variety = await getCatalogVarietyCollection(varietySlug);
  if (variety) {
    return (
      <PageShell>
        <PageMasthead
          crumbs={[
            { label: 'Home', href: '/' },
            { label: 'Varieties', href: '/varieties' },
            { label: variety.meta.name },
          ]}
          eyebrow={variety.meta.mineralSpecies}
          title={variety.meta.name}
          description={variety.meta.lede}
          meta={
            <>
              <span>
                <strong>{variety.stones.length}</strong>{' '}
                {variety.stones.length === 1 ? 'record' : 'records'}
              </span>
              <span>RI {variety.meta.refractiveIndexRange}</span>
              <span>Mohs {variety.meta.mohsHardness}</span>
            </>
          }
        />

        <CollectionExplorer initialItems={variety.stones} lockedVarietySlug={variety.meta.slug} />
      </PageShell>
    );
  }

  const colour = await getCatalogColourCollection(varietySlug);
  if (colour) {
    return (
      <PageShell>
        <PageMasthead
          crumbs={[{ label: 'Home', href: '/' }, { label: colour.meta.name }]}
          eyebrow="Spectral hue"
          title={colour.meta.name}
          description={colour.meta.lede}
          meta={
            <>
              {colour.meta.hex === null ? null : (
                <span>
                  <span
                    className="mp-swatch"
                    style={{ backgroundColor: colour.meta.hex }}
                    aria-hidden="true"
                  />
                  Recorded hue
                </span>
              )}
              <span>
                <strong>{colour.stones.length}</strong>{' '}
                {colour.stones.length === 1 ? 'record' : 'records'}
              </span>
            </>
          }
        />

        <CollectionExplorer initialItems={colour.stones} lockedColourSlug={colour.meta.slug} />
      </PageShell>
    );
  }

  // The single segment is not a variety or a colour. SoT 12.2 names exactly one
  // product detail, so a segment that resolves as a product is a fifth alias:
  // redirect it to /products/<slug> rather than render a second product page.
  // An unresolved segment is notFound(), exactly as before.
  return redirectToCanonicalProduct(varietySlug);
}
