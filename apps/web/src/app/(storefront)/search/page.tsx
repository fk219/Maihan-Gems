import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';

import { EmptyState } from '@/components/system/EmptyState';
import { PageMasthead } from '@/components/system/PageMasthead';
import { PageShell } from '@/components/system/PageShell';
import { EditorialBand } from '@/components/system/editorial/EditorialBand';
import { RecordCard } from '@/components/system/RecordCard';
import { gemstoneRecord } from '@/components/system/record-view';
import { searchCatalogGemstones } from '@/lib/mgh/adapters/catalog';
import { SITE_URL } from '@/lib/mgh/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;
  const query = q?.trim() || '';
  return {
    title: query ? `Search “${query}” | Maihan Gems` : 'Search the Vault | Maihan Gems',
    description: 'Search the live Maihan Gems catalogue by reference, variety, origin or cut.',
    alternates: { canonical: `${SITE_URL}/search` },
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() || '';
  const stones = query ? await searchCatalogGemstones(query, 24) : [];

  return (
    <PageShell editorial>
      <div className="mp-pagehead">
        <PageMasthead
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Search' }]}
          eyebrow="The vault ledger"
          title={query ? `Results for “${query}”` : 'Search the vault'}
          description={
            query
              ? `${stones.length} live record${stones.length === 1 ? '' : 's'} in the catalogue.`
              : 'Search by reference, variety, origin or cut.'
          }
        />

        <form action="/search" method="GET" role="search" className="mp-search">
          <Search className="mp-search__icon" aria-hidden="true" />
          <label htmlFor="vault-search-q" className="visually-hidden">
            Search the vault
          </label>
          <input
            id="vault-search-q"
            name="q"
            defaultValue={query}
            placeholder="Search reference, variety, origin or shape…"
            className="mp-search__input"
          />
          <button type="submit" className="mp-search__submit">
            Search
          </button>
        </form>
      </div>

      {!query ? (
        <EditorialBand
          bleed
          id="ed-search-band"
          kicker="Start here"
          title="Search by the stone, not the slogan."
          text={
            <p>
              A search returns the records the catalogue matches: a reference, a variety, an
              origin or the shape of the cut. A miss does not mean the vault is empty.
            </p>
          }
          actions={
            <>
              <Link className="ed-action" href="/gemstones">
                Browse the vault
              </Link>
              <Link className="ed-link" href="/concierge">
                Ask the concierge
              </Link>
            </>
          }
          note="Illustrative photograph."
          image={{
            src: '/media/stone-tanzanite.jpg',
            alt: 'A cut violet-blue tanzanite on dark velvet, an illustrative photograph',
            width: 1152,
            height: 864,
          }}
        />
      ) : stones.length === 0 ? (
        <EmptyState
          title={`No records in the vault match “${query}”.`}
          action={
            <>
              <Link href={`/concierge?q=${encodeURIComponent(query)}`} className="mp-action mp-action--primary">
                Ask the concierge
              </Link>
              <Link href="/gemstones" className="mp-action">
                Browse all stones
              </Link>
            </>
          }
        >
          Try a broader term: a variety, an origin, or the shape of the cut.
        </EmptyState>
      ) : (
        <ul className="mp-grid" role="list">
          {stones.map((stone) => (
            <li key={stone.id}>
              <RecordCard {...gemstoneRecord(stone)} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
