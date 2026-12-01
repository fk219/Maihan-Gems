'use client';

/**
 * apps/web/src/components/mgh/catalog/CartPageClient.tsx
 *
 * The vault tray. Presentation only: the merged tray still comes from
 * `useMergedBag` (the server cart authoritative, this device's bag merged into
 * it), removal and "Empty tray" call the same adapter methods, and the
 * checkout link is unchanged.
 *
 * What changed in Phase 3 is the surface and three honesty fixes:
 *
 *   - lines use the record card's language in row form (20 px tray, 64 px
 *     photograph, gold kind label, tabular price);
 *   - the summary states the subtotal and says the rest is quoted at checkout.
 *     It no longer asserts "Armoured courier — Included" or a 14-day return,
 *     neither of which is in any response this page can read;
 *   - a failed read of the server tray is stated as a failure instead of being
 *     rendered as an empty bag.
 *
 * No new client behaviour: one effect, one fetch, the same adapter calls.
 */
import Link from 'next/link';
import { Trash2 } from 'lucide-react';

import { CommerceLine, CommerceLines, SummaryPanel } from '@/components/commerce/CommerceLine';
import { convertedCell } from '@/components/commerce/money';
import { EmptyState } from '@/components/system/EmptyState';
import { ErrorState } from '@/components/system/ErrorState';
import { SectionHeader } from '@/components/system/SectionHeader';
import { OrderRowsPending } from '@/components/system/OrderBones';
import { useStorefront } from '@/components/mgh/providers/StorefrontProvider';
import { useMergedBag, type MghBagItem } from '@/lib/mgh/adapters/commerce';

const KIND_LABEL: Record<MghBagItem['kind'], string> = {
  gemstone: 'Loose stone',
  pair: 'Matched pair',
  setting: 'Setting',
  dyo: 'Commission',
  vault: 'Piece',
};

export function CartPageClient() {
  const bag = useMergedBag();
  const { currency } = useStorefront();
  const cart = bag.items;

  if (bag.loading && cart.length === 0) {
    return (
      <div className="mp-funnel">
        <SectionHeader title="Your selection" />
        <OrderRowsPending label="Opening your tray" count={2} />
      </div>
    );
  }

  if (bag.failed) {
    return (
      <ErrorState
        title="Your tray could not be read."
        recovery={
          <>
            <button type="button" className="mp-action mp-action--primary" onClick={() => void bag.reload()}>
              Try again
            </button>
            <Link href="/browse" className="mp-action">
              Browse the vault
            </Link>
          </>
        }
      >
        The vault did not answer, so this page cannot show what the tray holds. Nothing has been
        charged and no order has been created.
      </ErrorState>
    );
  }

  if (cart.length === 0) {
    return (
      <EmptyState
        title="Your vault tray is empty."
        action={
          <Link href="/browse" className="mp-action mp-action--primary">
            Browse the vault
          </Link>
        }
      >
        Browse loose stones, matched pairs and mountings. Nothing is held until you add it.
      </EmptyState>
    );
  }

  return (
    <div className="mp-funnel">
      <SectionHeader
        title="Your selection"
        line={`${bag.pieceCount} ${bag.pieceCount === 1 ? 'piece' : 'pieces'} held in the tray. Nothing is reserved until an order is placed.`}
        action={
          <button type="button" className="mp-action" onClick={() => void bag.clearTray()}>
            Empty tray
          </button>
        }
      />

      <div className="mp-columns">
        <CommerceLines itemLabel="Piece" currency={currency}>
          {cart.map((item) => {
            const facts = [`Ref ${item.sku}`, item.subtitle ?? ''];
            return (
              <CommerceLine
                key={item.serverItemId ?? item.id}
                kind={KIND_LABEL[item.kind]}
                name={item.name}
                facts={facts}
                quantity={item.quantity}
                amount={convertedCell(item.price * item.quantity, currency)}
                currency={currency}
                image={item.image.length > 0 ? { src: item.image, alt: '' } : null}
                removeAction={
                  <button
                    type="button"
                    className="mp-line__remove"
                    onClick={() => void bag.removeItem(item)}
                  >
                    <Trash2 aria-hidden="true" />
                    <span className="visually-hidden">Remove {item.name} from the tray</span>
                  </button>
                }
              />
            );
          })}
        </CommerceLines>

        <SummaryPanel
          id="mp-cart-summary"
          title="Summary"
          currency={currency}
          sticky
          rows={[
            { label: 'Subtotal', value: convertedCell(bag.subtotal, currency), total: true },
          ]}
          note="Shipping, duties and documentation are quoted at checkout. Nothing is added silently."
        >
          <Link href="/checkout/order-summary" className="mp-action mp-action--primary">
            Proceed to checkout
          </Link>
        </SummaryPanel>
      </div>
    </div>
  );
}
