import type { Metadata } from 'next';
import Link from 'next/link';

import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { RecordCard } from '@/components/system/RecordCard';
import { SectionHeader } from '@/components/system/SectionHeader';
import { pairRecord, settingRecord } from '@/components/system/record-view';
import { getFixtureSettingsCatalog, getMatchedPairCatalog } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fine Jewelry — Rings, Necklaces, Earrings & Pairs | Maihan Gems',
  description:
    'Rings, necklaces, earrings and matched gemstone pairs, with every stone weight and metal stated on the record.',
  alternates: {
    canonical: `${SITE_URL}/jewellery`,
  },
};

/** The four rooms. A room is a destination, not a record: no price is shown. */
const JEWELRY_ROOMS = [
  { id: 'rings', name: 'Rings', href: '/settings', meta: 'Mountings' },
  { id: 'necklaces', name: 'Necklaces and pendants', href: '/settings', meta: 'Mountings' },
  { id: 'earrings', name: 'Earrings', href: '/pairs', meta: 'Pairs' },
  { id: 'matched-pairs', name: 'Matched gemstone pairs', href: '/pairs', meta: 'Pairs' },
] as const;

export default async function JewelleryIndexPage() {
  // Real pairs from the catalogue; the settings family keeps rendering the
  // applet's ported fixture ledger verbatim (see the settings seam note in
  // adapters/catalog.ts and /settings).
  const pairs = await getMatchedPairCatalog(6);
  const settings = await getFixtureSettingsCatalog();

  return (
    <PageShell overlayHeader>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Fine jewellery' }]}
        eyebrow="The atelier"
        title="Finished at the bench."
        description="Rings, necklaces, earrings and matched pairs, each printed with the metal, the stone weight and the record behind it."
        action={
          <Link href="/design-your-own" className="mp-action">
            Open the configurator
          </Link>
        }
        meta={
          <>
            <span>
              <strong>{pairs.length}</strong> matched pairs on this page
            </span>
            <span>
              <strong>{settings.length}</strong> settings in the reference ledger
            </span>
          </>
        }
      />

      <section aria-labelledby="mp-rooms-title">
        <SectionHeader
          id="mp-rooms-title"
          title="The four rooms"
          line="Each room opens the records filed under it. No room carries a price of its own."
        />

        <ul className="mp-taxon-list" role="list">
          {JEWELRY_ROOMS.map((room) => (
            <li key={room.id} id={room.id}>
              <Link href={room.href} className="mp-taxon">
                <span className="mp-taxon__name">{room.name}</span>
                <span className="mp-taxon__meta">{room.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {pairs.length === 0 ? null : (
        <section aria-labelledby="mp-pairs-title">
          <SectionHeader
            id="mp-pairs-title"
            title="Matched pairs"
            line="Two stones recorded as one matched set. The weight shown is the set's total, as the record carries it."
            action={
              <Link href="/pairs" className="mp-action">
                All matched pairs
              </Link>
            }
          />

          <ul className="mp-grid" role="list">
            {pairs.map((pair) => (
              <li key={pair.id}>
                <RecordCard {...pairRecord(pair)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {settings.length === 0 ? null : (
        <section aria-labelledby="mp-settings-title">
          <SectionHeader
            id="mp-settings-title"
            title="Mountings"
            line="Ring, earring and pendant settings, with the metals each design is catalogued in."
            action={
              <Link href="/settings" className="mp-action">
                All settings
              </Link>
            }
          />

          <ul className="mp-grid" role="list">
            {settings.slice(0, 6).map((setting) => (
              <li key={setting.sku}>
                <RecordCard {...settingRecord(setting)} />
              </li>
            ))}
          </ul>

          <p className="mp-section__line">
            Settings render from the reference ledger until the vendor catalogue lands.
          </p>
        </section>
      )}
    </PageShell>
  );
}
