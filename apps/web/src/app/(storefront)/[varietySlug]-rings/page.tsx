/**
 * apps/web/src/app/(storefront)/[varietySlug]-rings/page.tsx
 *
 * `/tsavorite-garnet-rings` — ready-made variety rings listing (Task 3,
 * target of the 99 observed /{variety}-rings routes). Filtered through the
 * Phase 3 port's kind/jewelleryType filters; the ready-made detail route
 * ([varietySlug]-rings/[productSlug]) renders the same canonical product
 * view as /products/[slug].
 */
import type { Metadata } from 'next';
import Link from 'next/link';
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
  return { title: `${varietySlug.replace(/-/g, ' ')} rings | Maihan Gems` };
}

export default async function VarietyRingsIndexPage({ params, searchParams }: PageProps) {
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
      filters: { variety: [varietySlug], kind: ['READY_MADE'], jewelleryType: ['RING'] },
    })
  ).value;
  const items = productItems(result);

  return (
    <PageShell editorial>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: variety.display_name, href: `/${varietySlug}` },
          { label: 'Rings' },
        ]}
        eyebrow="Ready-made rings"
        title={`${variety.display_name} rings`}
        description={`Completed rings recorded with a ${variety.display_name.toLowerCase()} stone. Metal, weight and price are shown only where the record carries them.`}
        meta={
          items.length === 0 ? (
            <>No rings currently listed</>
          ) : (
            <>
              <span className="tabular">{items.length}</span>{' '}
              {items.length === 1 ? 'ring' : 'rings'} on this page
            </>
          )
        }
      />

      <EditorialBand
        bleed
        id="ed-rings-band"
        kicker="Ready-made"
        title="A ring is two decisions, made once."
        text={
          <p>
            A stone and a mounting, already fitted and recorded as one piece. Metal, weight and
            price appear only where the record carries them.
          </p>
        }
        note="Illustrative photograph."
        image={{
          src: '/media/setting-ring.jpg',
          alt: 'A gold ring setting photographed on a light ground, an illustrative photograph',
          width: 1152,
          height: 864,
        }}
      />

      {items.length === 0 ? (
        <EmptyState
          title={`No ready-made ${variety.display_name} rings are currently listed.`}
          action={
            <Link href={`/${varietySlug}`} className="mp-action">
              Browse all {variety.display_name}
            </Link>
          }
        >
          Ready-made rings appear here when a completed piece has been recorded.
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
        basePath={listingBasePath(`/${varietySlug}-rings`, urlParams)}
        previousCursor={null}
        nextCursor={result.meta.next_cursor}
        hasNext={result.meta.has_more}
      />
    </PageShell>
  );
}
