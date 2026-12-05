import Link from 'next/link';
import { MediaImage } from '@/components/mgh/ui/MediaImage';
import type { FreshProductDetail } from '@/lib/mgh/adapters/products';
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

function mm(value: string | number | null): string | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? `${n} mm` : null;
}

export function ProductCatalogueView({ product }: { product: FreshProductDetail }) {
  const price = money(product.price_amount, product.currency);
  const sold = product.status === 'SOLD';
  const images = product.media.filter((m) => m.kind === 'IMAGE').map((m) => m.url);
  const video = product.media.find((m) => m.kind === 'VIDEO');
  const [hero, ...rest] = images;

  const specs: Array<{ label: string; value: string | null }> = [
    { label: 'Reference', value: product.ref },
    { label: 'Type', value: productKindLabel(product.kind) },
    {
      label: 'Jewellery type',
      value: product.jewellery_type ? product.jewellery_type.toLowerCase().replace(/_/g, ' ') : null,
    },
    {
      label: 'Total carat weight',
      value: product.set_weight_ct != null ? `${Number(product.set_weight_ct).toFixed(2)} ct` : null,
    },
    { label: 'Pieces', value: product.set_pieces != null ? String(product.set_pieces) : null },
    { label: 'Colour', value: product.colour },
    { label: 'Gemstone', value: product.gemstone_name },
    {
      label: 'Gemstone weight',
      value:
        product.gemstone_weight_ct != null ? `${Number(product.gemstone_weight_ct).toFixed(2)} ct` : null,
    },
    { label: 'Setting', value: product.setting_name },
    { label: 'Length', value: mm(product.set_members[0]?.length_mm ?? null) },
    { label: 'Width', value: mm(product.set_members[0]?.width_mm ?? null) },
    { label: 'Depth', value: mm(product.set_members[0]?.depth_mm ?? null) },
  ];

  return (
    <div className="golden-cloud-gallery min-h-screen font-[family-name:var(--font-eb-garamond)] text-[#1A1612]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <nav
          aria-label="Breadcrumb"
          className="mb-8 text-xs uppercase tracking-[0.22em] text-[#76726A]"
        >
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="hover:text-[#1A1612]">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/products" className="hover:text-[#1A1612]">
                Ready-made jewellery
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-[#1A1612]">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-[26px] border border-[#E5D4B3] bg-[#F1ECE2]">
              <div className="relative aspect-square">
                {hero ? (
                  <MediaImage
                    src={hero}
                    alt={product.name}
                    priority
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-6xl text-[#C5A059]/40">
                    {product.name.charAt(0)}
                  </div>
                )}
              </div>
            </div>
            {rest.length ? (
              <div className="grid grid-cols-4 gap-3">
                {rest.slice(0, 8).map((src, index) => (
                  <div
                    key={src}
                    className="relative aspect-square overflow-hidden rounded-xl border border-[#E5D4B3] bg-[#F1ECE2]"
                  >
                    <MediaImage
                      src={src}
                      alt={`${product.name} view ${index + 2}`}
                      sizes="15vw"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : null}
            {video ? (
              <a
                href={video.url}
                className="inline-flex text-xs uppercase tracking-[0.2em] text-[#9A7B2C] underline-offset-4 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Watch the piece on video
              </a>
            ) : null}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.28em] text-[#9A7432]">
                <span className="h-px w-6 bg-[#C5A059]" />
                <span>{productKindLabel(product.kind)}</span>
              </div>
              <h1 className="text-3xl leading-[1.12] sm:text-4xl lg:text-[42px]">{product.name}</h1>
              <p className="text-xs uppercase tracking-[0.2em] text-[#76726A]">
                SKU: {product.ref}
              </p>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl text-[#1A1612]">{price ?? 'Price on request'}</span>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${
                  sold ? 'bg-[#1A1612] text-[#F7F5F0]' : 'bg-[#E8F0E8] text-[#3F6B4A]'
                }`}
              >
                {sold ? 'Sold' : 'Available'}
              </span>
            </div>

            {product.description ? (
              <p className="whitespace-pre-line text-base leading-relaxed text-[#5C4E3C]">
                {product.description}
              </p>
            ) : null}

            {sold ? (
              <div className="space-y-3 rounded-2xl border border-[#E5D4B3] bg-[#FAF8F4] p-5">
                <p className="text-sm text-[#5C4E3C]">
                  This piece has been sold. It remains in the catalogue for reference;
                  browse the vault for available pieces.
                </p>
                <Link
                  href="/products"
                  className="inline-flex rounded-full bg-[#1A1612] px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F7F5F0]"
                >
                  Browse available pieces
                </Link>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-[#E5D4B3] bg-[#FAF8F4] p-5">
                <p className="text-sm text-[#5C4E3C]">
                  Enquire about this piece and we will confirm availability, sizing and
                  insured delivery.
                </p>
                <Link
                  href={`/contact?piece=${encodeURIComponent(product.ref)}`}
                  className="inline-flex rounded-full bg-[#1A1612] px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F7F5F0]"
                >
                  Enquire about this piece
                </Link>
              </div>
            )}

            <dl className="divide-y divide-[#EADBC0] border-y border-[#EADBC0] text-sm">
              {specs
                .filter((spec) => spec.value)
                .map((spec) => (
                  <div key={spec.label} className="flex items-baseline justify-between gap-6 py-2.5">
                    <dt className="text-[#76726A]">{spec.label}</dt>
                    <dd className="text-right font-medium capitalize text-[#1A1612]">{spec.value}</dd>
                  </div>
                ))}
            </dl>

            <div className="flex flex-wrap gap-4 text-xs uppercase tracking-[0.18em] text-[#9A7B2C]">
              {product.gemstone_ref ? (
                <Link href={`/product/${product.gemstone_ref}`} className="hover:text-[#1A1612]">
                  View the gemstone
                </Link>
              ) : null}
              {product.setting_ref || product.setting_sku ? (
                <Link
                  href={`/settings/${product.setting_sku ?? product.setting_ref}`}
                  className="hover:text-[#1A1612]"
                >
                  View the setting
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {product.set_members.length ? (
          <section className="mt-16 border-t border-[#EADBC0] pt-10">
            <h2 className="text-2xl">Stones in this piece</h2>
            <p className="mt-2 text-sm text-[#76726A]">
              Every member below is a catalogue row with its own reference and weight.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {product.set_members.map((member) => (
                <div
                  key={`${member.position}-${member.gemstone_ref ?? 'member'}`}
                  className="rounded-2xl border border-[#E5D4B3] bg-[#FAF8F4] p-5"
                >
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#9A7B2C]">
                    Stone {member.position + 1}
                  </p>
                  {member.gemstone_ref ? (
                    <Link
                      href={`/product/${member.gemstone_ref}`}
                      className="mt-1 block text-base hover:text-[#9A7B2C]"
                    >
                      {member.gemstone_name ?? member.gemstone_ref}
                    </Link>
                  ) : (
                    <p className="mt-1 text-base">{member.gemstone_name ?? 'Unlinked stone'}</p>
                  )}
                  <p className="mt-1 text-xs text-[#76726A]">
                    {[
                      member.gemstone_ref,
                      member.weight_ct != null ? `${Number(member.weight_ct).toFixed(2)} ct` : null,
                      member.note,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
