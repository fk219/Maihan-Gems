import type { Metadata } from 'next';
import Link from 'next/link';

import { DyoConfiguratorClient } from '@/components/mgh/dyo/DyoConfiguratorClient';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { SectionHeader } from '@/components/system/SectionHeader';
import {
  getDyoConfiguratorPool,
  getDyoLedgerSample,
  getDyoRecentCodes,
} from '@/lib/mgh/adapters/dyo.js';
import { SITE_URL } from '@/lib/mgh/site-url';

/**
 * M5 — the DYOJ entry page over the repo's REAL DYO seam.
 *
 * The studio itself (the interactive configurator) is a later phase and is
 * mounted here unchanged. This page is the entry: what the studio builds, the
 * four steps, and the entry into the studio.
 *
 * The three "what you can create" items are families, not records: they carry
 * no price and no destination of their own. The only door into the studio is
 * the section action and `#dyoj-studio`, which the storefront header links to.
 */

const DYOJ_HOW_IT_WORKS = [
  {
    step: 'Step 01',
    title: 'Pick your loose stone',
    description:
      'Filter the vault by variety, shape, carat weight, colour and budget. Each stone shows the photographs and the certificate fields its record carries.',
  },
  {
    step: 'Step 02',
    title: 'Choose a compatible setting',
    description:
      'The studio narrows the settings to the ones catalogued for the chosen stone’s cut and measured size, so a mount is never proposed for a stone it cannot hold.',
  },
  {
    step: 'Step 03',
    title: 'Set the metal and the size',
    description:
      'Choose from the metals the setting is catalogued in, then set the ring size. The studio prints the price for the exact combination you have chosen.',
  },
  {
    step: 'Step 04',
    title: 'Review, then commission',
    description:
      'Read the itemised price before anything is ordered. Our Geneva jewellers set the stone by hand; the finished piece ships insured in 14 days.',
  },
] as const;

const DYOJ_FAMILIES = [
  {
    name: 'Custom rings',
    body: 'A loose stone and a ring setting, measured to the stone’s pavilion and girdle.',
  },
  {
    name: 'Custom pendants',
    body: 'A loose stone and a pendant basket, with the chain chosen from the setting record.',
  },
  {
    name: 'Custom earrings',
    body: 'A matched stone pair and an earring mount, so both stones stay in one piece.',
  },
] as const;

export const metadata: Metadata = {
  title: 'DYOJ — Design Your Own Jewelry | Maihan Gems',
  description:
    'Learn how DYOJ works, then build a custom ring, pendant or pair of earrings by pairing a loose gemstone with a Geneva setting.',
  alternates: {
    canonical: `${SITE_URL}/design-your-own`,
  },
};

interface PageProps {
  searchParams?: Promise<{
    stone?: string;
    setting?: string;
    metal?: string;
    size?: string;
    settingid?: string;
  }>;
}

export default async function DesignYourOwnPage(props: PageProps) {
  const sp = props.searchParams ? await props.searchParams : {};
  const [{ stones, settings }, ledgerSample, recentCodes] = await Promise.all([
    getDyoConfiguratorPool(96),
    getDyoLedgerSample(),
    getDyoRecentCodes(2),
  ]);

  return (
    <PageShell overlayHeader>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Design your own' }]}
        eyebrow="The DYOJ bespoke studio"
        title="Design your own jewellery."
        description="Pair a loose stone from the vault with a handcrafted Geneva setting, choose the metal and the size, and read the itemised price before you commission."
        action={
          <>
            <a href="#dyoj-studio" className="mp-action mp-action--primary">
              Start designing
            </a>
            {ledgerSample === null ? null : (
              <Link
                href={`/design-your-own/review/${encodeURIComponent(ledgerSample)}`}
                className="mp-action"
              >
                View the latest commission
              </Link>
            )}
          </>
        }
        meta={
          stones.length === 0 || settings.length === 0 ? undefined : (
            <>
              <span>
                <strong>{stones.length}</strong> stones in the studio pool
              </span>
              <span>
                <strong>{settings.length}</strong> compatible settings
              </span>
            </>
          )
        }
      />

      <section aria-labelledby="mp-how-dyoj-title">
        <SectionHeader
          id="mp-how-dyoj-title"
          title="How DYOJ works"
          line="Four steps from a loose stone to a finished piece, with the price printed before the commission."
        />

        <ol className="mp-steps">
          {DYOJ_HOW_IT_WORKS.map((step) => (
            <li key={step.step} className="mp-step">
              <p className="mp-step__label">{step.step}</p>
              <h3 className="mp-step__title">{step.title}</h3>
              <p className="mp-step__body">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="mp-dyoj-families-title">
        <SectionHeader
          id="mp-dyoj-families-title"
          title="What you can create"
          line="Three families of piece. A family is not a record, so none of them carries a price."
          action={
            <a href="#dyoj-studio" className="mp-action">
              Open the studio
            </a>
          }
        />

        <ul className="mp-taxon-list" role="list">
          {DYOJ_FAMILIES.map((family) => (
            <li key={family.name}>
              <div className="mp-panel mp-panel--stack">
                <h3 className="mp-step__title">{family.name}</h3>
                <p className="mp-step__body">{family.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="dyoj-studio" aria-labelledby="mp-dyoj-studio-title">
        <SectionHeader
          id="mp-dyoj-studio-title"
          title="Build your piece"
          line="Select a stone, a compatible setting, the metal and the ring size below."
        />

        <DyoConfiguratorClient
          stones={stones}
          settings={settings}
          recentCodes={recentCodes}
          initialStoneId={sp.stone}
          initialSettingSlug={sp.setting}
          initialMetalCode={sp.metal}
          initialSize={sp.size}
        />
      </section>
    </PageShell>
  );
}
