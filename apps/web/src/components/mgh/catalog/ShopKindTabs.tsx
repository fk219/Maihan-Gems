'use client';

import Link from 'next/link';
import { useState } from 'react';

import { EmptyState } from '@/components/system/EmptyState';
import { RecordCard } from '@/components/system/RecordCard';
import { pairRecord, settingRecord } from '@/components/system/record-view';
import type { GemstoneItem, MatchedPairItem, SettingItem } from '@/lib/mgh/fixtures';
import { CollectionExplorer } from './CollectionExplorer';

type Kind = 'stones' | 'pairs' | 'settings';

const KINDS: readonly { readonly id: Kind; readonly label: string }[] = [
  { id: 'stones', label: 'Stones' },
  { id: 'pairs', label: 'Pairs' },
  { id: 'settings', label: 'Settings' },
];

/**
 * The three kinds of record, as one segmented control. Native buttons, so the
 * control is operable by Tab and Enter without a custom key map; only the
 * active panel is mounted, and only the active tab points at it.
 */
export function ShopKindTabs({
  stones,
  pairs,
  settings,
}: {
  stones: GemstoneItem[];
  pairs: MatchedPairItem[];
  settings: SettingItem[];
}) {
  const [activeKind, setActiveKind] = useState<Kind>('stones');

  const count = (kind: Kind): number =>
    kind === 'stones' ? stones.length : kind === 'pairs' ? pairs.length : settings.length;

  return (
    <div>
      <div role="tablist" aria-label="Shop by record kind" className="mp-tabs">
        {KINDS.map((kind) => {
          const selected = activeKind === kind.id;
          return (
            <button
              key={kind.id}
              type="button"
              role="tab"
              id={`mp-shop-tab-${kind.id}`}
              aria-selected={selected}
              aria-controls={selected ? `mp-shop-panel-${kind.id}` : undefined}
              onClick={() => setActiveKind(kind.id)}
              className="mp-tab"
            >
              {kind.label} ({count(kind.id)})
            </button>
          );
        })}
      </div>

      {activeKind === 'stones' ? (
        <div role="tabpanel" id="mp-shop-panel-stones" aria-labelledby="mp-shop-tab-stones">
          <CollectionExplorer initialItems={stones} />
        </div>
      ) : null}

      {activeKind === 'pairs' ? (
        <div role="tabpanel" id="mp-shop-panel-pairs" aria-labelledby="mp-shop-tab-pairs">
          {pairs.length === 0 ? (
            <EmptyState
              title="No matched pairs are on file yet."
              action={
                <Link href="/settings" className="mp-action">
                  See every setting
                </Link>
              }
            >
              A pair is recorded when two stones are matched as one set.
            </EmptyState>
          ) : (
            <>
              <p className="mp-section__line">
                Matched pairs are designed for earrings only, so both stones stay in one piece.
              </p>
              <ul className="mp-grid" role="list">
                {pairs.map((pair) => (
                  <li key={pair.id}>
                    <RecordCard {...pairRecord(pair)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}

      {activeKind === 'settings' ? (
        <div role="tabpanel" id="mp-shop-panel-settings" aria-labelledby="mp-shop-tab-settings">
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
        </div>
      ) : null}
    </div>
  );
}
