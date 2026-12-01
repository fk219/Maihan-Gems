import type { Metadata } from 'next';

import VarietiesIndexPage from '@/components/mgh/catalog/VarietiesIndexPage';
import { SITE_URL } from '@/lib/mgh/site-url';

export const metadata: Metadata = {
  title: 'Natural Gemstones — Ruby, Sapphire, Diamond, Emerald & More | Maihan Gems',
  description:
    'Explore all natural gemstone families offered at Maihan Gems—including Ruby, Sapphire, Diamond, Emerald, Tanzanite, Spinel, Tourmaline, Alexandrite, and Tsavorite.',
  alternates: {
    canonical: `${SITE_URL}/varieties`,
  },
};

/**
 * `/varieties` — the storefront header is absolute on this path (it is not
 * ours to change), so the shell reserves its height in a dark shelf.
 */
export default function VarietiesRoute(): React.JSX.Element {
  return <VarietiesIndexPage overlayHeader />;
}
