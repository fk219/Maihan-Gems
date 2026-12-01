/**
 * `/checkout/confirmation/<orderNumber>` — the authoritative order receipt,
 * rendered strictly from the fresh-api order read model
 * (`GET /api/v1/orders/{order_number}`). Nothing is fabricated here: a freshly
 * placed order stays PENDING_PAYMENT until the payment step settles it.
 *
 * Phase 3 turned the page into a calm receipt on the shared theme: the order
 * reference, the lines the ledger returns, the totals it returns, and what
 * happens next. No celebration, no confetti, no invented delivery estimate.
 *
 * The read, the auth header, the 404 → not-found rule and the money values are
 * unchanged.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';

import { SummaryPanel } from '@/components/commerce/CommerceLine';
import { amountCell } from '@/components/commerce/money';
import { PageMasthead } from '@/components/system/PageMasthead';
import { SectionHeader } from '@/components/system/SectionHeader';
import { SITE_URL } from '@/lib/mgh/site-url';

const FRESH_API_URL = process.env['FRESH_API_URL'] ?? 'http://127.0.0.1:3010';

const statusLabel = (status: string) => status.replaceAll('_', ' ').toLowerCase();

const longDate = (value: string): string =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

interface PageProps {
  params: Promise<{ orderId: string }>;
  searchParams?: Promise<{ token?: string }>;
}

interface FreshOrder {
  order_number: string;
  email: string;
  status: string;
  currency: string;
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  grand_total: string;
  shipping_address: Record<string, string | null> | null;
  customer_note: string | null;
  placed_at: string;
  paid_at: string | null;
  items: Array<{
    description: string;
    code_snapshot: string;
    quantity: number;
    unit_price: string;
    line_total: string;
  }>;
  events: Array<{ event: string; created_at: string }>;
}

async function readOrder(orderNumber: string, accessToken?: string | null): Promise<FreshOrder | null> {
  try {
    const session = (await cookies()).get('maihan_customer_session')?.value;
    const qs = accessToken ? `?token=${encodeURIComponent(accessToken)}` : '';
    const res = await fetch(`${FRESH_API_URL}/api/v1/orders/${encodeURIComponent(orderNumber)}${qs}`, {
      cache: 'no-store',
      headers: session ? { authorization: `Bearer ${session}` } : {},
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('order read failed');
    return (await res.json()) as FreshOrder;
  } catch {
    throw new Error('The order could not be loaded.');
  }
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { orderId } = await params;
  const token = (await searchParams)?.token ?? null;
  try {
    const order = await readOrder(decodeURIComponent(orderId), token);
    if (!order) {
      return { title: 'Order Not Found', robots: { index: false, follow: false } };
    }
    return {
      title: `Order ${order.order_number} (${order.status})`,
      description: `Server-authoritative order status for ${order.order_number}: ${order.status}.`,
      robots: { index: false, follow: false },
      alternates: { canonical: `${SITE_URL}/checkout/confirmation/${order.order_number}` },
    };
  } catch {
    return { title: 'Order confirmation | Maihan Gems', robots: { index: false, follow: false } };
  }
}

export default async function OrderConfirmationPage({ params, searchParams }: PageProps) {
  const { orderId } = await params;
  const token = (await searchParams)?.token ?? null;
  const order = await readOrder(decodeURIComponent(orderId), token);
  if (!order) notFound();

  const isPending = order.status === 'PENDING_PAYMENT';
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);

  return (
    <>
      <PageMasthead
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Vault tray', href: '/cart' },
          { label: 'Checkout', href: '/checkout/order-summary' },
          { label: order.order_number },
        ]}
        eyebrow="Order ledger"
        title={`Order ${order.order_number}`}
        description={`Placed ${longDate(order.placed_at)}${
          order.email ? ` · correspondence to ${order.email}` : ''
        }`}
        action={<span className="mp-chip">{statusLabel(order.status)}</span>}
        meta={
          <>
            <span>
              <strong>{itemCount}</strong> {itemCount === 1 ? 'piece' : 'pieces'} reserved
            </span>
            {order.paid_at === null ? null : <span>Payment recorded {longDate(order.paid_at)}</span>}
          </>
        }
      />

      <div className="mp-columns">
        <div className="mp-stack">
          <section aria-labelledby="mp-receipt-items">
            <SectionHeader
              id="mp-receipt-items"
              title="Reserved pieces"
              line="Read from the order's own line records. No line is summarised away."
            />

            {order.items.length === 0 ? (
              <p className="mp-note">The ledger returned no lines for this order.</p>
            ) : (
              <ul className="mp-receipt" role="list">
                <li className="mp-receipt__head" aria-hidden="true">
                  <span>Piece</span>
                  <span>Amount ({order.currency})</span>
                </li>
                {order.items.map((item, index) => (
                  <li key={`${item.code_snapshot}-${index}`} className="mp-receipt__line">
                    <div className="mp-receipt__item">
                      <p className="mp-receipt__name">{item.description}</p>
                      <p className="mp-receipt__meta">
                        {item.code_snapshot} · Qty {item.quantity} · {amountCell(item.unit_price)} each
                      </p>
                    </div>
                    <p className="mp-line__amount">{amountCell(item.line_total)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="mp-receipt-delivery">
            <SectionHeader id="mp-receipt-delivery" title="Delivery destination" />

            {order.shipping_address === null ? (
              <p className="mp-note">Not recorded on this order.</p>
            ) : (
              <address className="mp-receipt__item">
                <span className="mp-receipt__name">{order.shipping_address['recipient'] ?? '—'}</span>
                <span className="mp-receipt__meta">{order.shipping_address['line1'] ?? '—'}</span>
                {order.shipping_address['line2'] ? (
                  <span className="mp-receipt__meta">{order.shipping_address['line2']}</span>
                ) : null}
                <span className="mp-receipt__meta">
                  {order.shipping_address['postal_code']} {order.shipping_address['city']},{' '}
                  {order.shipping_address['country']}
                </span>
              </address>
            )}

            {order.customer_note ? (
              <p className="mp-note" style={{ marginTop: 12 }}>
                Note on the order: {order.customer_note}
              </p>
            ) : null}
          </section>
        </div>

        <SummaryPanel
          id="mp-receipt-totals"
          title="Order totals"
          currency={order.currency}
          sticky
          rows={[
            { label: 'Subtotal', value: amountCell(order.subtotal) },
            ...(Number(order.discount) > 0
              ? [{ label: 'Discount', value: `−${amountCell(order.discount)}` }]
              : []),
            { label: 'Shipping', value: amountCell(order.shipping) },
            { label: 'Tax', value: amountCell(order.tax) },
            { label: 'Order total', value: amountCell(order.grand_total), total: true },
          ]}
          note={
            isPending
              ? 'Payment is pending. The order is recorded and the pieces are reserved; this page shows what the ledger records and nothing more.'
              : 'This order is settled in the ledger. Keep the reference for correspondence with the atelier.'
          }
        >
          <Link href="/browse" className="mp-action mp-action--primary">
            Continue exploring
          </Link>
          <Link href="/contact" className="mp-action">
            Contact the atelier
          </Link>
        </SummaryPanel>
      </div>

      {/* Next steps and the ledger trail are page-level sections, not part of
          the receipt's left column: on a phone the totals panel then follows
          the pieces it totals, instead of arriving after everything else. */}
      <div className="mp-stack">
        <section aria-labelledby="mp-receipt-next">
          <SectionHeader
            id="mp-receipt-next"
            title="Next steps"
            line="Three things this page can tell you honestly, and nothing it cannot."
          />

          <ol className="mp-steps mp-steps--three">
            <li className="mp-step">
              <p className="mp-step__label">Reference</p>
              <h3 className="mp-step__title">Keep the order number</h3>
              <p className="mp-step__body">
                Quote {order.order_number} in any message about this order. The ledger is the
                record; this page only reads it.
              </p>
            </li>
            <li className="mp-step">
              <p className="mp-step__label">Settlement</p>
              <h3 className="mp-step__title">{isPending ? 'Payment is pending' : 'Payment is recorded'}</h3>
              <p className="mp-step__body">
                {isPending
                  ? 'The order is recorded and the pieces are reserved. The payment provider confirms settlement; this page cannot mark it early.'
                  : 'The ledger records this order as settled. Nothing further is owed on it here.'}
              </p>
            </li>
            <li className="mp-step">
              <p className="mp-step__label">Correspondence</p>
              <h3 className="mp-step__title">Questions go to the atelier</h3>
              <p className="mp-step__body">
                <Link href="/contact">Contact the atelier</Link> with the reference above and a
                specialist answers from the order record.
              </p>
            </li>
          </ol>
        </section>

        {order.events.length === 0 ? null : (
          <section aria-labelledby="mp-receipt-events">
            <SectionHeader id="mp-receipt-events" title="Ledger events" />
            <ul className="mp-receipt" role="list">
              {order.events.map((event, index) => (
                <li key={`${event.event}-${index}`} className="mp-receipt__line">
                  <span className="mp-receipt__name">{event.event}</span>
                  <span className="mp-receipt__meta">
                    {new Date(event.created_at).toLocaleString('en-GB')}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
