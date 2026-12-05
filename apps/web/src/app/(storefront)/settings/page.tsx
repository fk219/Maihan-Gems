import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState } from '@/components/system/EmptyState';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialStrip } from '@/components/system/editorial/EditorialStrip';
import { RecordCard } from '@/components/system/RecordCard';
import { SectionHeader } from '@/components/system/SectionHeader';
import { settingRecord } from '@/components/system/record-view';
import { getFixtureSettingsCatalog } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ring, Necklace & Earring Settings | Maihan Gems',
  description:
    'Every ring, necklace and earring setting on file, with the metals, styles and stone shapes each record carries.',
  alternates: {
    canonical: `${SITE_URL}/settings`,
  },
};

/**
 * The four setting types the storefront header links to. Each tile reports how
 * many designs the ledger holds; it is a summary, not a record, so it carries
 * no price and does not pretend to be a control.
 *
 * `#ring-settings`, `#necklace-settings`, `#earring-settings` and
 * `#three-stone-settings` are the header dropdown's in-page anchors and must
 * stay on this page.
 */
interface SettingRoom {
  readonly id: string;
  readonly name: string;
  readonly meta: string;
}

/**
 * The strip's three photographs. Each is a catalogued mounting style, and each
 * plate opens the matching room anchor further down the page. They are
 * illustrative: no photograph is the record of a specific SKU.
 */
const SETTING_STRIP_IMAGES: Readonly<Record<string, string>> = {
  'ring-settings': '/media/setting-ring.jpg',
  'necklace-settings': '/media/setting-pendant.jpg',
  'earring-settings': '/media/setting-earrings.jpg',
};

export default async function SettingsIndexPage() {
  const settings = await getFixtureSettingsCatalog();

  const rings = settings.filter((setting) => setting.category === 'ring');
  const earrings = settings.filter((setting) => setting.category === 'earrings');
  const pendants = settings.filter((setting) => setting.category === 'pendant');
  const threeStone = settings.filter(
    (setting) => /three[- ]stone/i.test(setting.style) || /three[- ]stone/i.test(setting.name),
  );

  const countLabel = (count: number): string =>
    count === 0 ? 'None on file' : `${count} ${count === 1 ? 'design' : 'designs'}`;

  const rooms: readonly SettingRoom[] = [
    {
      id: 'ring-settings',
      name: 'Ring settings',
      meta: countLabel(rings.length),
    },
    {
      id: 'necklace-settings',
      name: 'Necklace and pendant settings',
      meta: countLabel(pendants.length),
    },
    {
      id: 'earring-settings',
      name: 'Earring settings',
      meta: countLabel(earrings.length),
    },
    {
      id: 'three-stone-settings',
      name: 'Three-stone and baguette mounts',
      meta: countLabel(threeStone.length),
    },
  ];

  return (
    <PageShell overlayHeader editorial>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Settings' }]}
        eyebrow="The mountings atelier"
        title="Ring, necklace and earring settings."
        description="Every mount on file, with the metals it is catalogued in and the styles it is built for. A setting is calibrated to the stone it will hold; choosing the stone comes first."
        action={
          <Link href="/design-your-own" className="mp-action">
            Pair a setting with a stone
          </Link>
        }
        meta={
          <>
            <span>
              <strong>{rings.length}</strong> ring {rings.length === 1 ? 'design' : 'designs'}
            </span>
            <span>
              <strong>{earrings.length}</strong> earring{' '}
              {earrings.length === 1 ? 'design' : 'designs'}
            </span>
            <span>
              <strong>{pendants.length}</strong> pendant{' '}
              {pendants.length === 1 ? 'design' : 'designs'}
            </span>
          </>
        }
      />

      <section aria-labelledby="mp-setting-types-title">
        <SectionHeader
          id="mp-setting-types-title"
          title="Setting types"
          line="Counts derived from the records below. A type carries no price of its own; the price belongs to the record."
        />

        <EditorialStrip
          labelledBy="mp-setting-types-title"
          layout="three"
          note="Illustrative photographs of the mounting style, not of a specific SKU."
          items={rooms
            .filter((room) => SETTING_STRIP_IMAGES[room.id] !== undefined)
            .map((room) => ({
              id: room.id,
              href: `#${room.id}`,
              name: room.name,
              meta: room.meta,
              image: {
                src: SETTING_STRIP_IMAGES[room.id]!,
                alt: `An illustrative photograph of a ${room.name.toLowerCase()} style`,
              },
            }))}
        />
      </section>

      <section id="settings-all" aria-labelledby="mp-all-settings-title">
        <SectionHeader
          id="mp-all-settings-title"
          title="Shop all settings"
          line="Every mounting the catalogue holds, with the base price and the metals each design is recorded in."
          action={
            <Link href="/design-your-own" className="mp-action">
              Open the configurator
            </Link>
          }
        />

        {settings.length === 0 ? (
          <EmptyState
            title="No settings are on file yet."
            action={
              <Link href="/pairs" className="mp-action">
                See the matched pairs
              </Link>
            }
          >
            Mountings appear here when the vendor catalogue lands.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {settings.map((setting) => (
              <li key={setting.sku}>
                <RecordCard {...settingRecord(setting)} />
              </li>
            ))}
          </ul>
        )}

        <p className="mp-section__line">
          Settings render from the reference ledger until the vendor catalogue lands.
        </p>
      </section>
    </PageShell>
  );
}
