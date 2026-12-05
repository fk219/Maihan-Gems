/**
 * apps/web/src/app/(storefront)/products/[productSlug]/page.tsx
 *
 * Finished jewellery first (the 285 products in `fresh.products`), then the
 * gemstone applet as a compatibility fallback for legacy `/products/<stone>`
 * links. Product pages are sourced from `catalogue/products/:slug` and render
 * only fields the row carries.
 */
import { notFound } from 'next/navigation';

import { siteBaseUrl, productJsonLd } from '../../../../lib/jsonld.js';
import { JsonLd } from '../../../../components/seo/JsonLd.js';
import { ProductDetailView } from '@/components/mgh/catalog/ProductDetailView';
import { ProductCatalogueView } from '@/components/mgh/catalog/ProductCatalogueView';
import { getPdpCatalogGemstone } from '@/lib/mgh/adapters/catalog';
import { getFreshProductBySlug } from '@/lib/mgh/adapters/products';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ productSlug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<{ title: string }> {
  const { productSlug } = await params;
  const product = await getFreshProductBySlug(productSlug).catch(() => null);
  if (product) return { title: `${product.name} | Maihan Gems` };
  const resolved = await getPdpCatalogGemstone(productSlug).catch(() => null);
  return resolved ? { title: `${resolved.displayTitle} | Maihan Gems` } : { title: 'Product | Maihan Gems' };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { productSlug } = await params;
  const product = await getFreshProductBySlug(productSlug);

  if (product) {
    return <ProductCatalogueView product={product} />;
  }

  const resolved = await getPdpCatalogGemstone(productSlug);
  if (!resolved) {
    notFound();
  }
  // Task 8 (unchanged rule): JSON-LD from the SAME server data the page
  // renders — the port DTO plus the breadcrumb trail this page builds
  // (SITE_URL provides the canonical base; the adapter keeps the row's own
  // provenance, so nothing is synthesised for the offer).
  const jsonLdPayload = resolved.productDetail
    ? (() => {
        const base = siteBaseUrl();
        const crumbs = [
          { label: 'Home', href: '/' },
          ...(resolved.productDetail.variety !== null
            ? [{ label: resolved.productDetail.variety.name, href: `/${resolved.productDetail.variety.slug}` }]
            : []),
          { label: resolved.productDetail.title },
        ];
        return productJsonLd(base, resolved.productDetail, crumbs);
      })()
    : null;
  return (
    <>
      {jsonLdPayload ? <JsonLd payload={jsonLdPayload} /> : null}
      <ProductDetailView stone={resolved.stone} />
    </>
  );
}
