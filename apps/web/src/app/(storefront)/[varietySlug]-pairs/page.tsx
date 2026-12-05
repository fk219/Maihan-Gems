/**
 * apps/web/src/app/(storefront)/[varietySlug]-pairs/page.tsx
 *
 * `/tsavorite-garnet-pairs` — matched-pair variety listing (Task 3). Same
 * ONE-dynamic-route shape as the variety page, filtered to STONE_PAIR via
 * the Phase 3 port's `kind` filter. No per-variety page exists.
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { catalogServer } from '../../../lib/catalog-server.js';
import { listingBasePath, listingQuery, productItems, type ListingParams } from '../../../lib/catalog-view.js';
import { Pagination } from '../../../components/design-system/Pagination.js';
import { EmptyState } from '@/components/system/EmptyState';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { RecordCard } from '@/components/system/RecordCard';
import { productSummaryRecord } from '@/components/system/record-view';

// Route segment config. Catalog views render per request from the cached
// CatalogQueryService (doc 12.3: Server-rendered, cacheable, no per-user
// state); there is deliberately no build-time catalogue, so Next must not
// prerender this route (it would otherwise invoke the page with empty params
// during `next build`). Runtime caching stays in the service, not in Next.
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ varietySlug: string }>;
  searchParams: Promise<ListingParams>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { varietySlug } = await params;
  return { title: `${varietySlug.replace(/-/g, ' ')} pairs | Maihan Gems` };
}

export default async function VarietyPairsIndexPage({ params, searchParams }: PageProps) {
  const { varietySlug } = await params;
  const urlParams = await searchParams;
  const query = listingQuery(urlParams);
  const service = catalogServer();

  const taxonomy = (await service.getTaxonomy()).value;
  const variety = taxonomy.varieties.find((v) => v.slug === varietySlug);
  if (variety === undefined || variety.state !== 'ACTIVE') notFound();

  const result = (
    await service.listProducts({
      ...query,
      filters: { variety: [varietySlug], kind: ['STONE_PAIR'] },
    })
  ).value;
  const items = productItems(result);

  return (
    <PageShell editorial>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: variety.display_name, href: `/${varietySlug}` },
          { label: 'Pairs' },
        ]}
        eyebrow="Matched pairs"
        title={`${variety.display_name} pairs`}
        description={`Pairs of ${variety.display_name} recorded as a single matched set. Each record states the weight it carries; no balance claim is made beyond the data.`}
        meta={
          items.length === 0 ? (
            <>No pairs currently listed</>
          ) : (
            <>
              <span className="tabular">{items.length}</span>{' '}
              {items.length === 1 ? 'pair' : 'pairs'} on this page
            </>
          )
        }
      />

      <EditorialBand
        bleed
        id="ed-pairs-band"
        kicker="The pair"
        title="Two stones, one recorded set."
        text={
          <p>
            A pair is a record of its own: two stones catalogued together, with the weight the set
            carries. The page never claims a balance the record does not state.
          </p>
        }
        note="Illustrative photograph."
        image={{
          src: '/media/stone-sapphire-pair.jpg',
          alt: 'A matched pair of blue sapphires on a dark ground, an illustrative photograph',
          width: 2505,
          height: 1409,
        }}
      />

      {items.length === 0 ? (
        <EmptyState
          title={`No ${variety.display_name} pairs are currently listed.`}
        >
          Pairs appear here when a matched set has been recorded.
        </EmptyState>
      ) : (
        <ul className="mp-grid" role="list">
          {items.map((product) => (
            <li key={product.slug}>
              <RecordCard {...productSummaryRecord(product.summary)} />
            </li>
          ))}
        </ul>
      )}

      <Pagination
        basePath={listingBasePath(`/${varietySlug}-pairs`, urlParams)}
        previousCursor={null}
        nextCursor={result.meta.next_cursor}
        hasNext={result.meta.has_more}
      />
    </PageShell>
  );
}
