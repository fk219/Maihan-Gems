import type { Metadata } from 'next';
import type { GemstoneItem } from '@/lib/mgh/fixtures';
import { VARIETIES_META } from '@/lib/mgh/fixtures';
import { getHomeCatalogGemstones } from '@/lib/mgh/adapters/catalog';
import { VARIETY_PLATE } from '@/lib/mgh/illustrative';

import { HeroSection } from '@/components/mgh/home/v15/HeroSection';
import {
  EditorialHome,
  type EditorialEvidence,
  type EditorialPiece,
  type EditorialStone,
  type EditorialVariety,
} from '@/components/mgh/home/v24/EditorialHome';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Maihan Gems: Natural Gemstones and Fine Jewelry',
  description:
    'Maihan Gems is a gemstone house: natural loose stones, matched pairs and atelier mountings, each published with the record behind it.',
  alternates: {
    canonical: '/',
  },
};

/**
 * The eight stone varieties in the catalogue taxonomy, each paired with the
 * catalogue's representative photograph of that variety. `rings` and
 * `necklaces` are jewellery kinds rather than stones and are excluded.
 *
 * The plates live in lib/mgh/illustrative.ts so a family page and a colour
 * page resolve the same photograph. They are illustrative stand-ins, not the
 * record of any lot; each band that uses one says so in its own line and the
 * site-wide demo badge carries the same notice.
 */
const STONE_VARIETY_SLUGS: ReadonlySet<string> = new Set(Object.keys(VARIETY_PLATE));

/**
 * The collection's own plates. These are the second set of committed
 * illustrative photographs (media/stock), chosen so the tray does not repeat
 * the exact frame the variety band uses. Each is a photograph of the variety,
 * not of the pictured record's stone, and the tray says so in its own line.
 */
const COLLECTION_PHOTO: Readonly<Record<string, { src: string; width: number; height: number }>> = {
  tanzanite: { src: '/media/stock/tanzanite.jpg', width: 1444, height: 1141 },
  sapphire: { src: '/media/stock/sapphire.jpg', width: 3000, height: 4000 },
  emerald: { src: '/media/stock/emerald.jpg', width: 1920, height: 1590 },
  ruby: { src: '/media/stock/ruby.jpg', width: 1920, height: 1275 },
  spinel: { src: '/media/stock/spinel.jpg', width: 2240, height: 1632 },
};

/** "6.5 – 7.0" from the taxonomy, with the dash normalised for the card. */
function mohs(value: string): string {
  return value.replace(/\s*[\u2013\u2014-]\s*/g, '-');
}

function buildVarieties(): EditorialVariety[] {
  return VARIETIES_META.filter((variety) => STONE_VARIETY_SLUGS.has(variety.slug)).map(
    (variety) => ({
      slug: variety.slug,
      name: variety.name,
      fact: `${variety.mineralSpecies} · ${mohs(variety.mohsHardness)} Mohs`,
      href: `/varieties/${variety.slug}`,
      image: VARIETY_PLATE[variety.slug]!,
    }),
  );
}

function isStone(record: GemstoneItem): boolean {
  return STONE_VARIETY_SLUGS.has(record.varietySlug);
}

function toStone(record: GemstoneItem): EditorialStone {
  const plate = COLLECTION_PHOTO[record.varietySlug];
  return {
    id: record.id,
    variety: record.variety,
    name: record.name,
    href: `/products/${record.slug}`,
    image: plate?.src ?? record.images[0]!,
    width: plate?.width ?? 1200,
    height: plate?.height ?? 1800,
    carat: record.carat,
    price: record.price,
  };
}

function toPiece(record: GemstoneItem): EditorialPiece {
  return {
    id: record.id,
    name: record.name,
    href: `/products/${record.slug}`,
    image: record.images[0]!,
    carat: record.carat,
    price: record.price,
  };
}

/** One record per variety, so the collection shows three stones, not three sizes of one. */
function firstOfEachVariety(records: readonly GemstoneItem[]): GemstoneItem[] {
  const seen = new Set<string>();
  const out: GemstoneItem[] = [];
  for (const record of records) {
    if (seen.has(record.varietySlug)) continue;
    seen.add(record.varietySlug);
    out.push(record);
  }
  return out;
}

/** A field the record does not carry prints as "Not recorded"; never a guess (INV-07). */
function value(raw: string | null | undefined): string {
  const text = raw?.trim();
  return text !== undefined && text.length > 0 ? text : 'Not recorded';
}

/**
 * The certificate band prints the record's own evidence plate. Only the five
 * fields that answer "what is this and where is it from" are taken, so the band
 * stays a band and the full sheet remains on the record page.
 */
function toEvidence(record: GemstoneItem | null): EditorialEvidence | null {
  if (record === null) return null;
  const report = record.evidence.reportNumber?.trim() ?? '';
  if (report.length === 0) return null;
  return {
    name: record.name,
    report,
    fields: [
      { label: 'Laboratory', value: value(record.evidence.laboratory) },
      { label: 'Origin', value: value(record.evidence.miningDistrict) },
      { label: 'Refractive index', value: value(record.evidence.refractiveIndex) },
      { label: 'Specific gravity', value: value(record.evidence.specificGravity) },
    ],
  };
}

/**
 * The hero is frozen by the brief and renders first, unchanged. Everything
 * below it is composed on the v24 editorial rhythm (one strip, one split band,
 * one record grid, one two-up, one ink band, one closing band). See
 * components/mgh/home/v24/EditorialHome.tsx and docs/REFERENCE_TIFFANY.md.
 */
export default async function HomePage() {
  const pool = await getHomeCatalogGemstones();

  const illustrated = pool.filter((record) => record.images.length > 0);
  const stones = firstOfEachVariety(illustrated.filter(isStone)).slice(0, 3);

  const jewellery = illustrated.filter(
    (record) => record.varietySlug === 'rings' || record.varietySlug === 'necklaces',
  );
  // The pendant photograph is the dark one, so it leads the pair.
  const pieces = [
    ...jewellery.filter((record) => record.varietySlug === 'necklaces'),
    ...jewellery.filter((record) => record.varietySlug === 'rings'),
  ].slice(0, 2);

  const certificate =
    stones.find((record) => (record.evidence.reportNumber ?? '').trim().length > 0) ?? null;

  return (
    <div className="mh15-home">
      <HeroSection />
      <EditorialHome
        varieties={buildVarieties()}
        stones={stones.map(toStone)}
        pieces={pieces.map(toPiece)}
        evidence={toEvidence(certificate)}
      />
    </div>
  );
}
