'use client';

/**
 * The receipt's error boundary. It renders inside the checkout group's
 * `PageShell`, so it supplies the masthead and the shared `ErrorState` only.
 *
 * The order itself is never affected by a failed read: the message says so, and
 * every recovery destination is a real route.
 */
import Link from 'next/link';

import { ErrorState } from '@/components/system/ErrorState';
import { PageMasthead } from '@/components/system/PageMasthead';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Vault tray', href: '/cart' },
          { label: 'Checkout', href: '/checkout/order-summary' },
          { label: 'Order record' },
        ]}
        eyebrow="Order ledger"
        title="This confirmation could not be loaded."
        description="The ledger did not answer, so the order record is unavailable here."
      />

      <ErrorState
        title="The order could not be read."
        recovery={
          <>
            <button type="button" className="mp-action mp-action--primary" onClick={() => reset()}>
              Try again
            </button>
            <Link href="/account/orders" className="mp-action">
              Order history
            </Link>
            <Link href="/contact" className="mp-action">
              Contact the atelier
            </Link>
          </>
        }
      >
        The order itself is not affected and nothing has been charged. If the record is needed now,
        the atelier can read it from the ledger with the order number.
      </ErrorState>
    </>
  );
}
