/**
 * apps/web/src/app/(storefront)/cart/page.tsx
 *
 * The vault tray on the shared page theme. The page supplies the shell and the
 * masthead; `CartPageClient` is the island that reads the merged tray through
 * `lib/mgh/adapters/commerce`, exactly as before.
 *
 * Presentation only: the authorisation cookie, the canonical origin and the
 * noindex rule are unchanged.
 */
import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { resolveSiteOrigin } from '../../../lib/site-origin.js';
import { CartPageClient } from '@/components/mgh/catalog/CartPageClient';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  // The canonical base is SITE_URL when configured, otherwise the origin of
  // the request. A deployment with neither gets no canonical rather than an
  // invented domain (and no runtime crash).
  const base = resolveSiteOrigin(await headers());
  return {
    title: 'Vault Selection Cart',
    description: 'Review your selected loose gemstones, matched pairs, and custom settings.',
    ...(base === null ? {} : { alternates: { canonical: `${base}/cart` } }),
    robots: { index: false, follow: false },
  };
}

export default function CartPage() {
  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Vault tray' }]}
        eyebrow="The private tray"
        title="Vault selection"
        description="Review the specimens and settings held for your commission. Each line carries the price its record does; shipping, duties and documentation are quoted at checkout."
      />
      <CartPageClient />
    </PageShell>
  );
}
