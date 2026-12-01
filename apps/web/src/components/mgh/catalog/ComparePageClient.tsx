'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';

import { useStorefront } from '@/components/mgh/providers/StorefrontProvider';
import { fetchFavoriteStones } from '@/lib/mgh/favorites-client';
import { fetchCompareSettings, type CompareSetting } from '@/lib/mgh/compare-client';
import type { GemstoneItem } from '@/lib/mgh/fixtures/types';
import { EmptyState } from '@/components/system/EmptyState';
import { SectionHeader } from '@/components/system/SectionHeader';
import { CardSkeletonGrid } from '@/components/system/Skeleton';

const money = (value: number, currency: string): string =>
  value > 0 ? `$${value.toLocaleString('en-US')} ${currency || 'USD'}` : 'Price on request';

const caratRange = (setting: CompareSetting): string => {
  if (setting.minCt == null && setting.maxCt == null) return '—';
  if (setting.minCt != null && setting.maxCt != null) return `${setting.minCt}–${setting.maxCt} ct`;
  return `${setting.minCt ?? setting.maxCt} ct`;
};

export function ComparePageClient() {
  const { compareList, toggleCompare, clearCompare } = useStorefront();
  const [gems, setGems] = useState<GemstoneItem[] | null>(null);
  const [settings, setSettings] = useState<CompareSetting[] | null>(null);

  const gemRefs = useMemo(
    () => compareList.filter((id) => !id.startsWith('S-') && !id.startsWith('J-')),
    [compareList],
  );
  const settingRefs = useMemo(() => compareList.filter((id) => id.startsWith('S-')), [compareList]);

  useEffect(() => {
    let alive = true;
    void Promise.all([fetchFavoriteStones(gemRefs), fetchCompareSettings(settingRefs)])
      .then(([gemstoneItems, settingItems]) => {
        if (!alive) return;
        setGems(gemstoneItems);
        setSettings(settingItems);
      })
      .catch(() => {
        if (!alive) return;
        setGems([]);
        setSettings([]);
      });
    return () => {
      alive = false;
    };
  }, [gemRefs, settingRefs]);

  const loading = gems === null || settings === null;
  const total = (gems?.length ?? 0) + (settings?.length ?? 0);

  if (loading) {
    return <CardSkeletonGrid count={3} />;
  }

  if (total === 0) {
    return (
      <EmptyState
        title="Nothing on the comparison table."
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
        Add up to four stones or settings with the scales icon beside a record and they will be
        read side by side here.
      </EmptyState>
    );
  }

  return (
    <>
      <p className="mp-masthead__meta">
        <span>
          <strong>{total}</strong> {total === 1 ? 'record' : 'records'} on the table
        </span>
      </p>

      {gems !== null && gems.length > 0 ? (
        <section aria-labelledby="mp-compare-gems">
          <SectionHeader
            id="mp-compare-gems"
            title="Loose gemstones"
            line="Carat, origin and price, read side by side."
            action={
              <button type="button" onClick={clearCompare} className="mp-action">
                <Trash2 aria-hidden="true" size={14} /> Clear comparison
              </button>
            }
          />

          <div className="mp-panel mp-table-scroll">
            <table className="mp-table">
              <thead>
                <tr>
                  <th scope="col">Piece</th>
                  <th scope="col">Variety</th>
                  <th scope="col">Carat</th>
                  <th scope="col">Shape</th>
                  <th scope="col">Origin</th>
                  <th scope="col" className="num">
                    Price
                  </th>
                  <th scope="col" className="num">
                    <span className="visually-hidden">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {gems.map((stone) => (
                  <tr key={stone.id}>
                    <td>
                      <Link href={`/products/${stone.slug}`}>{stone.name}</Link>
                      <br />
                      <span className="mp-taxon__meta">{stone.sku}</span>
                    </td>
                    <td>{stone.variety}</td>
                    <td>{stone.carat > 0 ? `${stone.carat.toFixed(2)} ct` : '—'}</td>
                    <td>{stone.shape ?? 'Not evidenced'}</td>
                    <td>{stone.origin || '—'}</td>
                    <td className="num">{money(stone.price, stone.currency)}</td>
                    <td className="num">
                      <button
                        type="button"
                        onClick={() => toggleCompare(stone.id)}
                        aria-label={`Remove ${stone.name} from comparison`}
                        className="mp-card-tool"
                      >
                        <Trash2 aria-hidden="true" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {settings !== null && settings.length > 0 ? (
        <section aria-labelledby="mp-compare-settings">
          <SectionHeader
            id="mp-compare-settings"
            title="Settings"
            line="Metal, style and the cuts each design accepts."
          />

          <div className="mp-panel mp-table-scroll">
            <table className="mp-table">
              <thead>
                <tr>
                  <th scope="col">Setting</th>
                  <th scope="col">Jewellery</th>
                  <th scope="col">Metal</th>
                  <th scope="col">Style</th>
                  <th scope="col">Carat range</th>
                  <th scope="col">Compatible cuts</th>
                  <th scope="col" className="num">
                    Price
                  </th>
                  <th scope="col" className="num">
                    <span className="visually-hidden">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {settings.map((setting) => (
                  <tr key={setting.ref}>
                    <td>
                      <Link href={`/settings/${setting.ref}`}>{setting.name}</Link>
                      <br />
                      <span className="mp-taxon__meta">{setting.ref}</span>
                    </td>
                    <td>{setting.jewelleryType}</td>
                    <td>{setting.metal}</td>
                    <td>{setting.style ?? '—'}</td>
                    <td>{caratRange(setting)}</td>
                    <td>{setting.compatibleShapes.length ? setting.compatibleShapes.join(', ') : '—'}</td>
                    <td className="num">{money(setting.price, setting.currency)}</td>
                    <td className="num">
                      <button
                        type="button"
                        onClick={() => toggleCompare(setting.ref)}
                        aria-label={`Remove ${setting.name} from comparison`}
                        className="mp-card-tool"
                      >
                        <Trash2 aria-hidden="true" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
