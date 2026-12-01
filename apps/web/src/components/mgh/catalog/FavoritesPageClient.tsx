'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';

import { useStorefront } from '@/components/mgh/providers/StorefrontProvider';
import { fetchFavoriteStones } from '@/lib/mgh/favorites-client';
import type { GemstoneItem } from '@/lib/mgh/fixtures/types';
import { EmptyState } from '@/components/system/EmptyState';
import { RecordCard } from '@/components/system/RecordCard';
import { gemstoneRecord } from '@/components/system/record-view';
import { CardSkeletonGrid } from '@/components/system/Skeleton';

export function FavoritesPageClient() {
  const { favorites, toggleFavorite } = useStorefront();
  const [stones, setStones] = useState<GemstoneItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchFavoriteStones(favorites)
      .then((items) => {
        if (alive) setStones(items);
      })
      .catch(() => {
        if (alive) setStones([]);
      });
    return () => {
      alive = false;
    };
  }, [favorites]);

  if (stones === null) {
    return <CardSkeletonGrid count={3} />;
  }

  if (stones.length === 0) {
    return (
      <EmptyState
        title="No saved stones yet."
        action={
          <>
            <Link href="/gemstones" className="mp-action mp-action--primary">
              Browse gemstones
            </Link>
            <Link href="/settings" className="mp-action">
              Browse settings
            </Link>
          </>
        }
      >
        Save a stone with the heart beside its record and it will be kept in this private shortlist
        on this device.
      </EmptyState>
    );
  }

  return (
    <>
      <p className="mp-masthead__meta">
        <span>
          <strong>{stones.length}</strong> saved {stones.length === 1 ? 'record' : 'records'} on
          this device
        </span>
        <span>
          <Heart aria-hidden="true" size={14} /> {favorites.length} in the tray
        </span>
      </p>

      <ul className="mp-grid" role="list">
        {stones.map((stone) => (
          <li key={stone.id}>
            <RecordCard {...gemstoneRecord(stone)} />
            <div className="mp-card-tools">
              <button
                type="button"
                className="mp-card-tool"
                onClick={() => toggleFavorite(stone.id)}
                aria-pressed
                aria-label={`Remove ${stone.name} from favourites`}
              >
                Remove from favourites
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
