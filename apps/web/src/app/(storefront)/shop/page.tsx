import type { Metadata } from 'next';
import Link from 'next/link';

import { ShopKindTabs } from '@/components/mgh/catalog/ShopKindTabs';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getAllGemstones, getAllMatchedPairs, getAllSettings } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const metadata: Metadata = {
  title: 'Shop Gemstones, Pairs & Settings',
  description:
    'Loose single-origin gemstones, matched earring pairs and Geneva precious-metal settings, read from the same catalogue.',
  alternates: {
    canonical: `${SITE_URL}/shop`,
  },
};

export default async function ShopPage() {
  const stones = await getAllGemstones();
  const pairs = await getAllMatchedPairs();
  const settings = await getAllSettings();

  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Shop' }]}
        eyebrow="The Maison collection"
        title="Shop by kind."
        description="Loose stones, matched pairs and mountings, read from the same catalogue. Each record carries the fields it holds; nothing on the card is inferred."
        action={
          <Link href="/browse" className="mp-action">
            Filter every loose stone
          </Link>
        }
        meta={
          <>
            <span>
              <strong>{stones.length}</strong> loose stones
            </span>
            <span>
              <strong>{pairs.length}</strong> matched pairs
            </span>
            <span>
              <strong>{settings.length}</strong> settings
            </span>
          </>
        }
      />

      <section aria-labelledby="mp-shop-kinds-title">
        <SectionHeader
          id="mp-shop-kinds-title"
          title="Three kinds of record"
          line="A loose stone, a matched pair and a setting are different records, so each gets its own list."
        />

        <ShopKindTabs stones={stones} pairs={pairs} settings={settings} />
      </section>
    </PageShell>
  );
}
