/**
 * `/checkout/secure-payment` — an entry alias of the funnel.
 *
 * The three `/checkout/*` routes are entry aliases of one stateful flow (the
 * flow advances in place, exactly as it shipped). The masthead is therefore
 * identical on all three: it names the checkout, not a stage the flow may not
 * have reached. The stepper inside `CheckoutFlow` carries the stage.
 */
import type { Metadata } from 'next';
import dynamicImport from 'next/dynamic';

import { PageMasthead } from '@/components/system/PageMasthead';
import { FunnelSkeleton } from '@/components/system/Skeleton';

export const metadata: Metadata = {
  title: 'Checkout | Maihan Gems',
  robots: { index: false, follow: false },
};

const CheckoutFlow = dynamicImport(() => import('@/components/mgh/checkout/CheckoutFlow'), {
  loading: () => <FunnelSkeleton label="Opening the checkout" />,
});

export default function Page() {
  return (
    <>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Vault tray', href: '/cart' },
          { label: 'Checkout' },
        ]}
        eyebrow="Checkout"
        title="Vault selection checkout"
        description="Three quiet steps: your selection and the address, then settlement, then the order record. Nothing is charged until you confirm the payment step."
      />
      <CheckoutFlow />
    </>
  );
}
