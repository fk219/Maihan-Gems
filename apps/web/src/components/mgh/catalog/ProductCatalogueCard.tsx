import Link from 'next/link';
import { MediaImage } from '@/components/mgh/ui/MediaImage';
import type { FreshProductRow } from '@/lib/mgh/adapters/products';
import { productKindLabel } from '@/lib/mgh/adapters/products';

function money(value: string | number | null, currency: string): string | null {
  if (value == null) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ProductCatalogueCard({ product }: { product: FreshProductRow }) {
  const price = money(product.price_amount, product.currency);
  const sold = product.status === 'SOLD';
  const meta = [
    product.jewellery_type ? product.jewellery_type.toLowerCase().replace(/_/g, ' ') : null,
    product.set_weight_ct != null ? `${Number(product.set_weight_ct).toFixed(2)} ct total` : null,
    product.colour,
  ].filter(Boolean);

  return (
    <article className="group overflow-hidden rounded-[22px] border border-[#E5D4B3] bg-[#FAF8F4] shadow-[0_14px_38px_rgba(185,150,75,0.12)] transition-all duration-500 hover:-translate-y-1 hover:border-[#C5A059] hover:shadow-[0_24px_56px_rgba(185,150,75,0.24)]">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-[#F1ECE2]">
          {product.primary_image ? (
            <MediaImage
              src={product.primary_image}
              alt={product.name}
              sizes="(max-width: 768px) 100vw, 25vw"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl text-[#C5A059]/50">
              {product.name.charAt(0)}
            </div>
          )}
          <span
            className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${
              sold ? 'bg-[#1A1612] text-[#F7F5F0]' : 'bg-[#F7F5F0]/95 text-[#3F6B4A]'
            }`}
          >
            {sold ? 'Sold' : 'Available'}
          </span>
        </div>
      </Link>
      <div className="space-y-2 p-5">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#9A7B2C]">
          {productKindLabel(product.kind)} · {product.ref}
        </p>
        <Link href={`/products/${product.slug}`} className="block">
          <h3 className="font-[family-name:var(--font-eb-garamond)] text-lg leading-snug text-[#1A1612] group-hover:text-[#9A7B2C]">
            {product.name}
          </h3>
        </Link>
        {meta.length ? <p className="text-xs capitalize text-[#76726A]">{meta.join(' · ')}</p> : null}
        <p className="pt-1 font-[family-name:var(--font-eb-garamond)] text-lg text-[#1A1612]">
          {price ?? 'Price on request'}
        </p>
      </div>
    </article>
  );
}
