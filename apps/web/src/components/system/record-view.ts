/**
 * apps/web/src/components/system/record-view.ts
 *
 * One place that turns a record into the fields RecordCard prints. Every
 * converted route uses these mappers, so the same record reads the same way on
 * the homepage, in a listing, in search, in favourites and on a product page.
 *
 * Nothing here computes a price, infers an origin or manufactures a
 * certificate reference. A value the record does not carry is simply omitted
 * from the card; the detail page is where "not recorded" is spelled out.
 */
import type { ProductSummary } from '@maihan/contracts';

import type { GemstoneItem, MatchedPairItem, SettingItem } from '@/lib/mgh/fixtures/types';
import { formatCarat, formatUsd } from '@/components/mgh/home/format';

import type { RecordCardProps, RecordKind } from './RecordCard.js';

const AVAILABILITY_LABEL: Record<string, string> = {
  IN_VAULT: 'In the vault',
  ON_MEMO: 'On memo',
  RESERVED: 'Reserved',
};

const PRODUCT_KIND: Record<ProductSummary['kind'], RecordKind> = {
  CONFIGURED: 'product',
  READY_MADE: 'product',
  LOOSE_STONE: 'gemstone',
  STONE_PAIR: 'pair',
  SETTING_ONLY: 'setting',
};

const SETTING_CATEGORY: Record<SettingItem['category'], string> = {
  ring: 'Ring',
  earrings: 'Earrings',
  pendant: 'Pendant',
};

function evidenceLabel(reportNumber: string | null | undefined, fallback?: string): string | undefined {
  const number = reportNumber?.trim();
  if (number !== undefined && number.length > 0) return number;
  return fallback;
}

export interface RecordCardOptions {
  readonly loading?: 'eager' | 'lazy';
  readonly badge?: string;
  /** The href the card points at; defaults to the record's canonical page. */
  readonly href?: string;
}

export function gemstoneRecord(
  stone: GemstoneItem,
  options: RecordCardOptions = {},
): RecordCardProps {
  const image = stone.images[0];
  return {
    kind: 'gemstone',
    href: options.href ?? `/products/${stone.slug}`,
    name: stone.name,
    facts: [stone.variety, formatCarat(stone.carat), stone.origin],
    price: formatUsd(stone.price),
    evidence: evidenceLabel(stone.evidence.reportNumber, AVAILABILITY_LABEL[stone.availability]),
    badge: options.badge,
    image: image === undefined ? null : { src: image },
    loading: options.loading,
  };
}

export function pairRecord(pair: MatchedPairItem, options: RecordCardOptions = {}): RecordCardProps {
  const image = pair.images[0];
  return {
    kind: 'pair',
    href: options.href ?? `/products/${pair.slug}`,
    name: pair.name,
    facts: [pair.variety, formatCarat(pair.totalCarat), pair.origin],
    price: formatUsd(pair.price),
    evidence: evidenceLabel(pair.evidence.reportNumber, AVAILABILITY_LABEL[pair.availability]),
    badge: options.badge,
    image: image === undefined ? null : { src: image },
    loading: options.loading,
  };
}

export function settingRecord(
  setting: SettingItem,
  options: RecordCardOptions = {},
): RecordCardProps {
  const image = setting.images[0];
  const metals = setting.metals.length;
  return {
    kind: 'setting',
    href: options.href ?? `/settings/${setting.sku}`,
    name: setting.name,
    facts: [
      SETTING_CATEGORY[setting.category],
      setting.style,
      metals > 0 ? `${metals} metal${metals === 1 ? '' : 's'}` : '',
    ].filter((fact) => fact.length > 0),
    price: formatUsd(setting.basePrice),
    evidence: options.badge,
    badge: options.badge,
    image: image === undefined ? null : { src: image },
    loading: options.loading,
  };
}

export function productSummaryRecord(
  product: ProductSummary,
  options: RecordCardOptions = {},
): RecordCardProps {
  const facts = [
    product.variety?.name ?? '',
    product.color?.name ?? '',
    product.total_weight_ct === null ? '' : `${product.total_weight_ct} ct`,
    `${product.stone_count} stone${product.stone_count === 1 ? '' : 's'}`,
  ].filter((fact) => fact.length > 0);

  const price =
    product.price_amount === null
      ? undefined
      : new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: product.currency,
          maximumFractionDigits: 0,
        }).format(Number(product.price_amount));

  return {
    kind: PRODUCT_KIND[product.kind],
    href: options.href ?? `/products/${product.slug}`,
    name: product.title,
    facts,
    price,
    evidence: product.availability ? 'Available' : 'Unavailable',
    badge: options.badge,
    /* ProductSummary carries no media field. The card says so rather than
       inventing a photograph (INV-07 / DESIGN_DIRECTION 8.3.9). */
    image: null,
    noImageCaption: 'No photograph on file',
    loading: options.loading,
  };
}
