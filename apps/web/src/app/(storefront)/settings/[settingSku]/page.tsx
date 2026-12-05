import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getFreshSettingBySkuOrSlug as getSettingBySkuOrSlug } from '@/lib/mgh/adapters/catalog';
import {
  SettingDetailGallery,
  SettingDetailClient,
  SettingDetailBelowFoldSections,
} from '@/components/mgh/catalog/SettingDetailClient';
import { PageShell } from '@/components/system/PageShell';
import { RecordHero } from '@/components/system/RecordHero';
import { SITE_URL } from '@/lib/mgh/site-url';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ settingSku: string }>;
}): Promise<Metadata> {
  const { settingSku } = await params;
  const setting = await getSettingBySkuOrSlug(settingSku);
  if (!setting) {
    return {
      title: 'Setting Not Found',
      description: 'The requested setting SKU does not exist in the Maihan Gems ledger.',
    };
  }
  return {
    title: `${setting.name} (${setting.sku})`,
    description: setting.lede,
    alternates: {
      canonical: `${SITE_URL}/settings/${setting.sku}`,
    },
  };
}

const CATEGORY_LABEL: Record<'ring' | 'earrings' | 'pendant', string> = {
  ring: 'Ring',
  earrings: 'Earrings',
  pendant: 'Pendant',
};

/** The record may or may not carry its unit; never print it twice. */
function millimetres(raw: string | null): string {
  const value = raw?.trim() ?? '';
  if (value.length === 0) return 'Not recorded';
  return /[a-z]/i.test(value) ? value : `${value} mm`;
}

export default async function SettingDetailPage({
  params,
}: {
  params: Promise<{ settingSku: string }>;
}) {
  const { settingSku } = await params;
  const setting = await getSettingBySkuOrSlug(settingSku);
  if (!setting) {
    notFound();
  }

  const facts = [
    { label: 'Category', value: CATEGORY_LABEL[setting.category] },
    { label: 'Style', value: setting.style.trim().length > 0 ? setting.style : 'Not recorded' },
    {
      label: 'Metals',
      value: setting.metals.length > 0 ? `${setting.metals.length} catalogued` : 'Not recorded',
    },
    {
      label: 'Band width',
      value: millimetres(setting.bandWidthMm),
    },
    {
      label: 'Gallery height',
      value: millimetres(setting.galleryHeightMm),
    },
    {
      label: 'Reference',
      value: setting.sku,
    },
  ];

  return (
    <PageShell editorial>
      <RecordHero
        kind="setting"
        name={setting.name}
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Fine jewellery', href: '/jewellery' },
          { label: 'Settings', href: '/settings' },
          { label: setting.name },
        ]}
        eyebrow={`Setting · ${CATEGORY_LABEL[setting.category]}`}
        description={setting.lede}
        facts={facts}
        evidence={
          setting.acceptsPairsOnly ? 'Accepts matched pairs only' : 'Takes a single stone'
        }
        media={<SettingDetailGallery setting={setting} />}
        panel={<SettingDetailClient setting={setting} />}
        priority
      />

      <SettingDetailBelowFoldSections setting={setting} />
    </PageShell>
  );
}
