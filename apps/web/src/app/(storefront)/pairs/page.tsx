import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState } from '@/components/system/EmptyState';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { RecordCard } from '@/components/system/RecordCard';
import { SectionHeader } from '@/components/system/SectionHeader';
import { pairRecord } from '@/components/system/record-view';
import { getFixtureEarringSettings, getMatchedPairCatalog } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Matched Gemstone Pairs for Earrings | Maihan Gems',
  description:
    'Natural spinel, tanzanite, sapphire and emerald pairs matched for size and colour, recorded as one matched set for a single pair of earrings.',
  alternates: {
    canonical: `${SITE_URL}/pairs`,
  },
};

export default async function MatchedPairsPage() {
  // Real matched pairs (quantityType='pair' rows) from the live catalogue.
  const pairs = await getMatchedPairCatalog();
  // Settings seam: the applet SettingItem (metals / sizes / shapes) is not
  // derivable from storefront-data rows without inventing fields, so the
  // earring setting links keep rendering the applet's ported fixture ledger
  // until a SettingItem-shaped accessor exists.
  const earringSettings = await getFixtureEarringSettings();

  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Matched pairs' }]}
        eyebrow="Matched sets"
        title="Matched gemstone pairs."
        description="Two stones recorded as one matched set. A pair attaches to an earring mount only, so both stones stay together in the finished piece."
        meta={
          <>
            <span>
              <strong>{pairs.length}</strong> {pairs.length === 1 ? 'pair' : 'pairs'} on file
            </span>
            <span>
              <strong>{earringSettings.length}</strong> earring{' '}
              {earringSettings.length === 1 ? 'mount' : 'mounts'}
            </span>
          </>
        }
      />

      <section aria-labelledby="mp-pair-mounts-title">
        <SectionHeader
          id="mp-pair-mounts-title"
          title="Earring mounts that take a pair"
          line="A pair may attach only to an earring setting. These mounts are catalogued to accept one."
        />

        {earringSettings.length === 0 ? (
          <EmptyState
            title="No earring mounts are on file yet."
            action={
              <Link href="/settings" className="mp-action">
                See every setting
              </Link>
            }
          >
            A pair needs an earring mount before it can be commissioned.
          </EmptyState>
        ) : (
          <ul className="mp-actions" role="list">
            {earringSettings.map((setting) => (
              <li key={setting.sku}>
                <Link href={`/settings/${setting.sku}`} className="mp-action">
                  {setting.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mp-pairs-title">
        <SectionHeader
          id="mp-pairs-title"
          title="Every matched pair on file"
          line="The weight shown is the set's total, as the record carries it. No balance claim is made beyond the recorded fields."
        />

        {pairs.length === 0 ? (
          <EmptyState
            title="No matched pairs are currently listed."
            action={
              <Link href="/browse" className="mp-action">
                Browse the loose stones
              </Link>
            }
          >
            Pairs appear here when a matched set has been recorded.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {pairs.map((pair) => (
              <li key={pair.id}>
                <RecordCard {...pairRecord(pair)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
