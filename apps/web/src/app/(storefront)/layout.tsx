import type { ReactNode } from 'react';
import { cookies } from 'next/headers';

import '../storefront-luxury.css';
import '../demo-content.css';
import '../storefront-overrides.css';
import '../../styles/vault-vitrine.css';
import '../../styles/vault-premium.css';
import '../../styles/vault-composition.css';
import '../../styles/vault-motion.css';
import '../../styles/maison.css';
import '../../styles/routes-salon.css';
import '../../styles/operator.css';
import '../../styles/cloth.css';
import '../../styles/mgh-applet.css';
import '../storefront-craft.css';
import '../../styles/home-hero.css';
import '../../styles/home-v15.css';
import '../../styles/maihan-pages.css';
import '../../styles/editorial-v24.css';
import { Toaster } from '../../components/system/Toaster.js';

import { AiConciergeLauncher } from '../../components/ai/AiConciergeLauncher.js';
import { StorefrontProvider } from '../../components/storefront/StorefrontProvider.js';
import { parseCurrency } from '../../lib/currency.js';
import { getFreshFxRates, isFreshCatalogueOffline } from '@/lib/mgh/adapters/catalog';

/* M2 — the migrated shell is the MaihanGems (applet) chrome, reproduced
   1:1: golden-cloud gallery wrapper, StorefrontHeader, MotionWrapper, the
   #main-content main landmark, ScrollToTopButton and StorefrontFooter. The
   repo's own provider still wraps the tree so the not-yet-migrated pages
   keep their FX/currency context; the applet's provider is mounted at the
   root layout (as in the reference app). */
import { StorefrontHeader } from '../../components/mgh/shell/StorefrontHeader.js';
import { StorefrontFooter } from '../../components/mgh/shell/StorefrontFooter.js';
import { StorefrontMotionWrapper } from '../../components/mgh/shell/StorefrontMotionWrapper.js';
import { ScrollToTopButton } from '../../components/mgh/shell/ScrollToTopButton.js';
import CartDrawer from '../../components/mgh/shell/CartDrawer.js';
import { DemoContentBadge } from '../../components/mgh/ui/DemoContentBadge.js';

export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const rates = getFreshFxRates();
  const cookieStore = await cookies();
  const initialCurrency = parseCurrency(cookieStore.get('maihan_currency')?.value) ?? 'USD';
  const offline = isFreshCatalogueOffline();
  return (
    <StorefrontProvider rates={rates} initialCurrency={initialCurrency}>
      <div className="relative min-h-screen flex flex-col golden-cloud-gallery overflow-x-clip">
        <StorefrontHeader />
        <DemoContentBadge />
        {offline ? (
          <p className="ngc-offline">
            Catalogue database is empty or not set up. Run: docker compose up -d, then pnpm storefront:db:setup
          </p>
        ) : null}
        <StorefrontMotionWrapper />
        {children}
        <ScrollToTopButton />
        <CartDrawer />
        <Toaster />
        <StorefrontFooter />
        {/* P1-29: mount the (formerly unreachable) concierge drawer. */}
        <AiConciergeLauncher />
      </div>
    </StorefrontProvider>
  );
}
