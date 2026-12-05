import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { VARIETY_PLATE, COLOUR_PLATE } from '@/lib/mgh/illustrative';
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
    const plate =
      VARIETY_PLATE[variety.meta.slug] ??
      variety.stones.find((stone) => stone.images.length > 0)?.images[0];
    return (
      <PageShell editorial>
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

        {plate === undefined ? null : (
          <EditorialBand
            bleed
            id="ed-variety-band"
            kicker="The family"
            title={`${variety.meta.name}, as the catalogue records it.`}
            text={
              <p>
                The family page carries the properties the catalogue holds before it shows a
                single record. Every plate below opens the record it pictures.
              </p>
            }
            actions={
              <Link className="ed-link" href="/gemstones">
                All gemstone families
              </Link>
            }
            note="Illustrative photograph of the variety."
            image={{
              src: plate,
              alt: `An illustrative photograph of ${variety.meta.name}`,
            }}
          />
        )}

        <CollectionExplorer initialItems={variety.stones} lockedVarietySlug={variety.meta.slug} />
      </PageShell>
    );
  }

  const colour = await getCatalogColourCollection(varietySlug);
  if (colour) {
    const plate =
      COLOUR_PLATE[colour.meta.slug] ??
      colour.stones.find((stone) => stone.images.length > 0)?.images[0];
    return (
      <PageShell editorial>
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

        {plate === undefined ? null : (
          <EditorialBand
            bleed
            id="ed-colour-band"
            kicker="The hue"
            title={`${colour.meta.name} stones, photographed.`}
            text={
              <p>
                A hue is a record field, not a marketing category. The list below is the stones
                whose recorded hue the catalogue carries.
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

  // The single segment is not a variety or a colour. SoT 12.2 names exactly one
  // product detail, so a segment that resolves as a product is a fifth alias:
  // redirect it to /products/<slug> rather than render a second product page.
  // An unresolved segment is notFound(), exactly as before.
  return redirectToCanonicalProduct(varietySlug);
}
