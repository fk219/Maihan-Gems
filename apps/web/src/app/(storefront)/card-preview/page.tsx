import type { Metadata } from 'next';

import { EmptyState } from '@/components/system/EmptyState';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { RecordCard } from '@/components/system/RecordCard';
import { RecordHero } from '@/components/system/RecordHero';
import { SectionHeader } from '@/components/system/SectionHeader';
import { gemstoneRecord } from '@/components/system/record-view';
import { getBrowseCatalogGemstones } from '@/lib/mgh/adapters/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Record surfaces | Maihan Gems',
  robots: { index: false, follow: false },
};

/**
 * `/card-preview` is the living spec for the two record surfaces. It renders a
 * real catalogue record, never sample data, so a later phase can diff the
 * component against the page it serves.
 *
 * Three card states are composed here on purpose (default, badge, no
 * photograph); hover and focus are interaction states and are captured by
 * `scripts/v16-page-audit.mjs` from this page.
 */
export default async function CardPreviewPage() {
  const stones = await getBrowseCatalogGemstones();
  const record = stones[0] ?? null;

  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Record surfaces' }]}
        eyebrow="Design system"
        title="One card, one hero."
        description="The canonical record card and the dedicated record hero, rendered against a live catalogue record: default, badge, and the no-photograph plate."
      />

      {record === null ? (
        <EmptyState title="The catalogue returned no records.">
          The card spec needs one live record to render. Seed the catalogue or point the adapter at a
          populated database.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="mp-spec-card">
            <SectionHeader
              id="mp-spec-card"
              title="RecordCard"
              line="20 px tray, 4 px mount, 16 px image at 4:5. One name line, one fact line, one price or evidence chip, one action link."
            />

            <ul className="mp-grid" role="list">
              <li>
                <RecordCard {...gemstoneRecord(record)} loading="eager" />
              </li>
              <li>
                <RecordCard {...gemstoneRecord(record)} loading="eager" badge="New to the vault" />
              </li>
              <li>
                <RecordCard
                  {...gemstoneRecord(record)}
                  loading="eager"
                  image={null}
                  noImageCaption="No photograph on file"
                />
              </li>
            </ul>

            <p className="mp-section__line">
              Hover lifts the card 2 px and softens the shadow. Focus-visible paints a 2 px gold
              ring on the card&rsquo;s one anchor. Neither changes the image scale.
            </p>
          </section>

          <section aria-labelledby="mp-spec-hero">
            <SectionHeader
              id="mp-spec-hero"
              title="RecordHero"
              line="Breadcrumb above, 28 px plate, photograph or composed plate on one side, the record identity on the other. Gold is used once: the primary action."
            />

            <RecordHero
              kind="gemstone"
              name={record.name}
              crumbs={[
                { label: 'Home', href: '/' },
                { label: 'Gemstones', href: '/varieties' },
                { label: record.name },
              ]}
              description={record.lede}
              facts={[
                { label: 'Carat', value: `${record.carat.toFixed(2)} ct` },
                { label: 'Origin', value: record.origin },
                { label: 'Treatment', value: record.treatmentDisclosed },
              ]}
              evidence={
                record.evidence.reportNumber ? `Report ${record.evidence.reportNumber}` : undefined
              }
              image={
                record.images[0] === undefined
                  ? null
                  : { src: record.images[0], width: 1200, height: 1500 }
              }
              noImageCaption="No photograph on file"
              primaryAction={{ href: `/products/${record.slug}`, label: 'Open the record' }}
              secondaryAction={{ href: '/contact', label: 'Request a viewing' }}
              priority
            />
          </section>
        </>
      )}
    </PageShell>
  );
}
