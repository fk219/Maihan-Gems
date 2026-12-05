import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCatalogueCard } from '@/components/mgh/catalog/ProductCatalogueCard';
import { getAllFreshProducts } from '@/lib/mgh/adapters/products';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ready-made Fine Jewellery | Maihan Gems',
  description:
    'Finished rings, necklaces, earrings and matched sets from the Maihan Gems vault. Every piece carries its own reference, stated metal, total carat weight and price.',
  alternates: { canonical: `${SITE_URL}/products` },
};

export default async function ProductsIndexPage() {
  const products = await getAllFreshProducts();
  const available = products.filter((p) => p.status !== 'SOLD').length;

  return (
    <div className="golden-cloud-gallery min-h-screen text-[#1A1612]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-8 text-xs uppercase tracking-[0.22em] text-[#76726A]"
        >
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/" className="hover:text-[#1A1612]">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-[#1A1612]">
              Ready-made jewellery
            </li>
          </ol>
        </nav>

        <div className="max-w-3xl space-y-4 border-b border-[#E5D4B3] pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#9A7B2C]">
            THE MAIHAN VAULT
          </p>
          <h1 className="font-[family-name:var(--font-eb-garamond)] text-4xl leading-tight sm:text-5xl">
            Ready-made Fine Jewellery
          </h1>
          <p className="text-base leading-relaxed text-[#5C4E3C]">
            {products.length.toLocaleString('en-US')} finished pieces from the live
            catalogue — {available.toLocaleString('en-US')} available and{' '}
            {(products.length - available).toLocaleString('en-US')} sold and kept for
            reference. Sold pieces stay visible but cannot be purchased.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs uppercase tracking-[0.18em] text-[#9A7B2C]">
            <Link href="/jewellery" className="hover:text-[#1A1612]">
              Fine jewellery
            </Link>
            <Link href="/settings" className="hover:text-[#1A1612]">
              Settings
            </Link>
            <Link href="/search" className="hover:text-[#1A1612]">
              Search the vault
            </Link>
          </div>
        </div>

        {products.length === 0 ? (
          <p className="py-20 text-center text-sm text-[#76726A]">
            The catalogue is temporarily unavailable. Please try again shortly.
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCatalogueCard key={product.ref} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
