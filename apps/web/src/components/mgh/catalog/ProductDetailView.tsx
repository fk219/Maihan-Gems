import Link from 'next/link';
import type { GemstoneItem } from '@/lib/mgh/fixtures';
import {
  ProductDetailGallery,
  ProductDetailActionsAndAccordion,
  ProductDetailBelowFoldSections,
} from './ProductDetailClient';
import { RecordCard } from '@/components/system/RecordCard';
import { RecordHero } from '@/components/system/RecordHero';
import { PageShell } from '@/components/system/PageShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import { gemstoneRecord } from '@/components/system/record-view';
import { SITE_URL } from '@/lib/mgh/site-url';
import { getCatalogRelatedGemstones } from '@/lib/mgh/adapters/catalog';

export function ProductDetailSkeleton() {
  return (
    <PageShell editorial>
      <div data-testid="product-detail-skeleton" aria-busy="true" aria-live="polite">
        <span className="visually-hidden text-[11px]">Loading product</span>
        <div className="mp-hero">
          <div className="mp-hero__media mh-skeleton" />
          <div className="mp-hero__body">
            <div className="mh-skeleton h-3 w-36" />
            <div className="mh-skeleton h-10 w-4/5 rounded-lg" />
            <div className="mh-skeleton h-24 w-full rounded-lg" />
            <div className="mh-skeleton h-12 w-48 rounded-full" />
          </div>
        </div>
      </div>
    </PageShell>
  );
}

export async function ProductDetailView({
  stone,
  breadcrumbVariety,
  isLoading = false,
}: {
  stone?: GemstoneItem | null;
  breadcrumbVariety?: { name: string; slug: string };
  isLoading?: boolean;
}) {
  if (isLoading || !stone) {
    return <ProductDetailSkeleton />;
  }

  const isJewellery = stone.varietySlug === 'rings' || stone.varietySlug === 'necklaces';
  // M2b data seam: related stones come from the live catalogue pool (same
  // variety first), not the fixture ledger; an empty pool renders no row.
  const related = await getCatalogRelatedGemstones(stone.id, stone.varietySlug, 3);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: stone.name,
    sku: stone.sku,
    description: stone.lede,
    image: stone.images.map((img) => `${SITE_URL}${img}`),
    brand: {
      '@type': 'Brand',
      name: 'Maihan Gems',
    },
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Carat', value: stone.carat },
      // INV-07 null-safety: a field the row does not evidence is rendered as
      // the applet's honest "Not evidenced" marker, never a fabricated value.
      { '@type': 'PropertyValue', name: 'Shape', value: stone.shape ?? 'Not evidenced' },
      { '@type': 'PropertyValue', name: 'Clarity', value: stone.clarity ?? 'Not evidenced' },
      {
        '@type': 'PropertyValue',
        name: 'Disclosed Treatment',
        value: stone.treatmentDisclosed || 'Not evidenced',
      },
      { '@type': 'PropertyValue', name: 'Origin', value: stone.origin || 'Not evidenced' },
    ],
    offers: {
      '@type': 'Offer',
      // SoT 12.2: `products/[slug]` is the canonical product detail. The
      // develop-era alias is a permanent redirect, so structured data must not
      // advertise it as the offer URL.
      url: `${SITE_URL}/products/${stone.slug}`,
      priceCurrency: 'USD',
      price: stone.price,
      availability: 'https://schema.org/InStock',
    },
  };

  const reportNumber = stone.evidence.reportNumber?.trim() ?? '';
  const facts = [
    { label: 'Carat', value: stone.carat > 0 ? `${stone.carat.toFixed(2)} ct` : 'Not recorded' },
    { label: 'Origin', value: stone.origin.trim().length > 0 ? stone.origin : 'Not recorded' },
    {
      label: 'Treatment',
      value: stone.treatmentDisclosed.trim().length > 0 ? stone.treatmentDisclosed : 'Not recorded',
    },
    { label: 'Shape', value: stone.shape ?? 'Not recorded' },
    { label: 'Clarity', value: stone.clarity ?? 'Not recorded' },
    { label: 'Reference', value: stone.sku },
  ];

  const crumbs = [
    { label: 'Home', href: '/' },
    ...(isJewellery
      ? [{ label: 'Fine jewellery', href: '/jewellery' }]
      : breadcrumbVariety === undefined
        ? [{ label: 'Gemstones', href: '/varieties' }]
        : [
            { label: 'Gemstones', href: '/varieties' },
            { label: breadcrumbVariety.name, href: `/varieties/${breadcrumbVariety.slug}` },
          ]),
    { label: stone.name },
  ];

  return (
    <PageShell editorial>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <RecordHero
        kind="gemstone"
        name={stone.name}
        crumbs={crumbs}
        eyebrow={isJewellery ? `Piece · ${stone.variety}` : `Loose stone · ${stone.variety}`}
        description={stone.lede}
        facts={facts}
        evidence={reportNumber.length > 0 ? `Report ${reportNumber}` : 'Certificate not recorded'}
        media={<ProductDetailGallery stone={stone} />}
        panel={<ProductDetailActionsAndAccordion stone={stone} />}
        priority
      />

      <ProductDetailBelowFoldSections stone={stone} />

      {related.length === 0 ? null : (
        <section aria-labelledby="related-stones-heading">
          <SectionHeader
            id="related-stones-heading"
            title={isJewellery ? 'You may also like' : 'More from the vault'}
            line="Records from the same family, printed with the fields they carry."
            action={
              <Link href={isJewellery ? '/jewellery' : '/browse'} className="mp-action">
                View all
              </Link>
            }
          />

          <ul className="mp-grid" role="list">
            {related.map((item) => (
              <li key={item.id}>
                <RecordCard {...gemstoneRecord(item)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="mp-record-cta">
        <SectionHeader
          id="mp-record-cta"
          title={isJewellery ? 'A collection of rare jewellery' : 'The rest of the vault'}
          line="Every record states its weight, its treatment and the laboratory that signed it. Where the record is silent, the page says so."
          action={
            <Link
              href={isJewellery ? '/jewellery' : '/varieties'}
              className="mp-action mp-action--primary"
            >
              {isJewellery ? 'Browse jewellery' : 'Browse gemstones'}
            </Link>
          }
        />
      </section>
    </PageShell>
  );
}
