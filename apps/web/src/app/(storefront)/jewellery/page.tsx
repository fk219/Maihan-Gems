import type { Metadata } from 'next';
import Link from 'next/link';

import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { EditorialPair } from '@/components/system/editorial/EditorialPair';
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

/** The four rooms, as two editorial pairs. A room is a destination, not a
 *  record: no price is shown, and the photograph is illustrative. */
const JEWELRY_PAIR = [
  {
    href: '/settings',
    title: 'Rings and necklaces',
    line: 'Mountings catalogued for a single stone, in every metal the ledger records.',
    cta: 'Open the mountings',
    image: {
      src: '/media/jew-emerald-necklace.jpg',
      alt: 'An emerald pendant necklace on a dark ground, an illustrative photograph',
    },
  },
  {
    href: '/pairs',
    title: 'Earrings and matched pairs',
    line: 'Two stones recorded as one matched set, or a pair already set as earrings.',
    cta: 'See the matched pairs',
    image: {
      src: '/media/setting-earrings.jpg',
      alt: 'A pair of earring mountings photographed on a light ground, an illustrative photograph',
    },
  },
] as const;

export default async function JewelleryIndexPage() {
  // Real pairs from the catalogue; the settings family keeps rendering the
  // applet's ported fixture ledger verbatim (see the settings seam note in
  // adapters/catalog.ts and /settings).
  const pairs = await getMatchedPairCatalog(6);
  const settings = await getFixtureSettingsCatalog();

  return (
    <PageShell overlayHeader editorial>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Fine jewellery' }]}
        eyebrow="The atelier"
        title="Finished at the bench."
        description="Rings, necklaces, earrings and matched pairs, printed with the fields each record carries."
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

      <EditorialPair
        id="mp-rooms"
        bleed
        kicker="The four rooms"
        title="Where a piece starts."
        line="A mounting, or a matched pair. Each room opens the records filed under it, and no room carries a price of its own."
        items={JEWELRY_PAIR}
      />

      <EditorialBand
        bleed
        id="ed-jewellery-band"
        kicker="The bench"
        title="The stone decides the mounting."
        text={
          <p>
            A setting is calibrated to the stone it will hold, so the studio fits the mount to the
            stone&rsquo;s shape and carat rather than the other way round.
          </p>
        }
        actions={
          <>
            <Link className="ed-action" href="/settings">
              Browse the settings
            </Link>
            <Link className="ed-link" href="/design-your-own">
              Open the configurator
            </Link>
          </>
        }
        note="Illustrative photograph."
        image={{
          src: '/media/jew-ruby-ring.jpg',
          alt: 'A ruby ring photographed on a dark ground, an illustrative photograph',
          width: 1152,
          height: 864,
        }}
      />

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

          <ul className="mp-grid mp-grid--two" role="list">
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
