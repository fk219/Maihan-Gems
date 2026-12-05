import type { Metadata } from 'next';
import Link from 'next/link';

import { CollectionExplorer } from '@/components/mgh/catalog/CollectionExplorer';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { RecordCard } from '@/components/system/RecordCard';
import { SectionHeader } from '@/components/system/SectionHeader';
import {
  getFreshVarietyLinks,
  getFreshColourLinks,
  getBrowseCatalogGemstones,
  type FreshVarietyLink,
} from '@/lib/mgh/adapters/catalog';
import { VARIETY_PLATE } from '@/lib/mgh/illustrative';
import { SITE_URL } from '@/lib/mgh/site-url';

export const metadata: Metadata = {
  title: 'Natural Gemstones — Ruby, Sapphire, Diamond, Emerald & More | Maihan Gems',
  description:
    'Explore all natural gemstone families offered at Maihan Gems—including Ruby, Sapphire, Diamond, Emerald, Tanzanite, Spinel, Tourmaline, Alexandrite, and Tsavorite.',
  alternates: {
    canonical: `${SITE_URL}/varieties`,
  },
};

type VarietyMeta = {
  slug: string;
  name: string;
  mineralSpecies: string;
  lede: string;
  count: number;
};

type ColourMeta = { slug: string; name: string; lede: string; hex: string | null; count: number };

function toVarietyMeta(link: FreshVarietyLink): VarietyMeta {
  return {
    slug: link.slug,
    name: link.name,
    mineralSpecies: link.species ?? link.familyName,
    lede: `${link.stones} stones in the vault — ${link.familyName} family.`,
    count: link.stones,
  };
}

export default async function VarietiesIndexPage({
  overlayHeader = false,
}: {
  overlayHeader?: boolean;
}): Promise<React.JSX.Element> {
  const [varietyLinks, colourLinks, allStones] = await Promise.all([
    getFreshVarietyLinks(),
    getFreshColourLinks(),
    getBrowseCatalogGemstones(),
  ]);
  // Only varieties the registry actually carries; the reference's invented
  // Diamond editorial card is dropped (no invented inventory).
  const varieties: VarietyMeta[] = varietyLinks.map(toVarietyMeta);
  const colours: ColourMeta[] = colourLinks.map((c) => ({
    slug: c.slug,
    name: c.name,
    lede: '',
    hex: c.hex,
    count: c.stones,
  }));

  return (
    <PageShell overlayHeader={overlayHeader} editorial>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Gemstones' }]}
        eyebrow="Natural gemstone vault"
        title="Every natural gemstone family."
        description="Select a family for its origin, its recorded properties and the loose stones the vault holds. Every plate on this page opens the family's own records."
        action={
          <Link href="/browse" className="mp-action">
            Open the filter view
          </Link>
        }
        meta={
          <>
            <span>
              <strong>{varieties.length}</strong> families
            </span>
            <span>
              <strong>{allStones.length}</strong> loose stones on record
            </span>
          </>
        }
      />

      <EditorialBand
        bleed
        id="ed-gemstones-band"
        kicker="The vault"
        title="A family first, then the stones."
        text={
          <p>
            Each family page carries the properties the catalogue records for it, before any
            record is shown. The filter view is for the stone that is already in mind.
          </p>
        }
        actions={
          <>
            <Link className="ed-action" href="/browse">
              Open the filter view
            </Link>
            <Link className="ed-link" href="#mp-colours-title">
              The colour collections
            </Link>
          </>
        }
        note="Illustrative photograph."
        image={{
          src: '/media/stone-emerald.jpg',
          alt: 'A cut green emerald on a dark ground, an illustrative photograph',
          width: 1152,
          height: 864,
        }}
      />

      <section aria-labelledby="mp-families-title">
        <SectionHeader
          id="mp-families-title"
          title="All gemstone types we offer"
          line="Each family plate opens the family page; the full loose-stone ledger is below."
        />

        <ul className="mp-grid" role="list">
          {varieties.map((variety) => {
            const representative = allStones.find((stone) => stone.varietySlug === variety.slug);
            const photograph = VARIETY_PLATE[variety.slug] ?? representative?.images[0];

            return (
              <li key={variety.slug}>
                <RecordCard
                  kind="family"
                  href={`/varieties/${variety.slug}`}
                  name={variety.name}
                  facts={[variety.mineralSpecies, `${variety.count} ${variety.count === 1 ? 'stone' : 'stones'}`]}
                  image={photograph === undefined ? null : { src: photograph }}
                  noImageCaption="No photograph on file"
                  loading="eager"
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="mp-colours-title">
        <SectionHeader
          id="mp-colours-title"
          title="Shop gemstones by colour"
          line="The spectral hue is a record field, not a marketing category: each list is the stones whose hue the catalogue carries."
        />

        <ul className="mp-taxon-list" role="list">
          {colours.map((colour) => (
            <li key={colour.slug}>
              <Link href={`/colour/${colour.slug}`} className="mp-taxon">
                <span className="mp-taxon__name">
                  {colour.hex === null ? null : (
                    <span
                      className="mp-swatch"
                      style={{ backgroundColor: colour.hex }}
                      aria-hidden="true"
                    />
                  )}
                  {colour.name}
                </span>
                <span className="mp-taxon__meta">
                  {colour.count} {colour.count === 1 ? 'stone' : 'stones'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="shop-all-gemstones" aria-labelledby="mp-all-stones-title">
        <SectionHeader
          id="mp-all-stones-title"
          title="Shop all loose gemstones"
          line="Every stone the catalogue holds, filterable by variety, budget, shape and treatment."
        />

        <CollectionExplorer initialItems={allStones} loadMore />
      </section>
    </PageShell>
  );
}
