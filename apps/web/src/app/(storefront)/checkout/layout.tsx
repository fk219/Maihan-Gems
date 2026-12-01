/**
 * apps/web/src/app/(storefront)/checkout/layout.tsx
 *
 * One plate for the whole checkout group: the three stage routes and the order
 * confirmation all sit on the shared page frame. Each page supplies its own
 * masthead, so the plate never prints a header twice.
 *
 * The portal theme wrapper and its dark toggle are gone: the funnel is the
 * paper theme now, and a toggle that themed a surface that is no longer there
 * would be a control that does nothing.
 */
import type { ReactNode } from 'react';

import { PageShell } from '@/components/system/PageShell';

export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return <PageShell>{children}</PageShell>;
}
