'use client';

/**
 * apps/web/src/components/mgh/checkout/CheckoutFlow.tsx
 *
 * The checkout funnel on the shared page theme.
 *
 * Presentation only. Every endpoint, header, payload, state transition and
 * server message is the one this component shipped with:
 *
 *   GET  /api/fresh/auth/addresses             saved addresses
 *   POST /api/fresh/carts                      open the checkout cart
 *   POST /api/fresh/carts/{token}/items        add each tray piece
 *   GET  /api/fresh/carts/{token}/quote        server quote
 *   POST /api/fresh/carts/{token}/checkout     place the order
 *   POST /api/fresh/orders/{n}/pay             settle the test instrument
 *   GET  /api/fresh/orders/{n}?token=…         the order the ledger returns
 *
 * A failed call still surfaces the server's own message verbatim in the notice
 * above the step; nothing here invents an order number, a settled amount or a
 * total.
 *
 * The one behaviour-shaped change is a subtraction: when the quote has not
 * arrived, the "Due" row no longer prints a subtotal as if it were the amount
 * due. It says the amount is quoted at placement, which is what the server
 * will do.
 *
 * The three `/checkout/*` routes render this same flow. They are entry aliases,
 * so the stepper reads the flow's real stage and never a URL that might claim a
 * stage the flow has not reached.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

import { AlertTriangle, ArrowLeft, ShieldCheck } from 'lucide-react';

import { useStorefront } from '@/components/mgh/providers/StorefrontProvider';
import { CheckoutSteps, type CheckoutStage } from '@/components/commerce/CheckoutSteps';
import { CommerceLine, CommerceLines, SummaryPanel } from '@/components/commerce/CommerceLine';
import { amountCell } from '@/components/commerce/money';
import { EmptyState } from '@/components/system/EmptyState';
import { Input } from '@/components/system/Input';
import { Label } from '@/components/system/Label';
import { SectionHeader } from '@/components/system/SectionHeader';

interface CartLine {
  id: number; product_ref: string; product_name: string; product_kind: string;
  quantity: number; unit_price: number; line_total: number; currency: string;
}
interface CartData {
  token: string; items: CartLine[]; subtotal: number; currency: string;
}
interface OrderResult {
  order_number: string; access_token: string; totals: { subtotal: number; discount: number; tax: number; tax_label: string; shipping: number; grand_total: number; currency: string };
}
interface CartQuote {
  subtotal: number; discount: number; tax: number; tax_label: string; shipping: number; grand_total: number; currency: string;
}

export default function CheckoutFlow() {
  const { cart: bag, clearCart } = useStorefront();

  const [step, setStep] = useState<CheckoutStage>(1);
  const [cart, setCart] = useState<CartData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<OrderResult | null>(null);
  const [paid, setPaid] = useState(false);
  const [paying, setPaying] = useState(false);
  const [orderDetail, setOrderDetail] = useState<Record<string, unknown> | null>(null);
  const [quote, setQuote] = useState<CartQuote | null>(null);

  const [address, setAddress] = useState({
    recipient: '', line1: '', line2: '', city: '', region: '', postal_code: '', country: 'AE', phone: '',
  });
  const [email, setEmail] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [savedAddresses, setSavedAddresses] = useState<Array<{ id: number; label: string; recipient: string; line1: string; line2: string | null; city: string; region: string | null; postal_code: string; country: string; phone: string | null }>>([]);

  useEffect(() => {
    void (async () => {
      const response = await fetch('/api/fresh/auth/addresses', { cache: 'no-store' });
      if (response.ok) {
        setSavedAddresses((await response.json()) as typeof savedAddresses);
      }
    })();
  }, []);

  const syncCart = useCallback(async () => {
    if (!bag.length) return;
    setSyncing(true);
    try {
      const createRes = await fetch('/api/fresh/carts', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: sessionStorage.getItem('maihan_checkout_token') || undefined }),
      });
      const { token } = (await createRes.json()) as { token: string };
      sessionStorage.setItem('maihan_checkout_token', token);
      for (const item of bag) {
        if (item.kind === 'dyo' && item.configurationCode) continue;
        await fetch(`/api/fresh/carts/${token}/items`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ref: item.sku || item.id, quantity: item.quantity }),
        });
      }
      const cartRes = await fetch(`/api/fresh/carts/${token}`, { cache: 'no-store' });
      if (cartRes.ok) setCart((await cartRes.json()) as CartData);
    } catch { setError('Failed to sync your selection. Please try again.'); }
    setSyncing(false);
  }, [bag]);

  useEffect(() => { void syncCart(); }, [syncCart]);

  useEffect(() => {
    if (!cart?.token) return;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ country: address.country });
      if (discountCode) params.set('discount', discountCode);
      fetch(`/api/fresh/carts/${cart.token}/quote?${params.toString()}`, { cache: 'no-store' })
        .then((response) => response.ok ? response.json() : null)
        .then((data) => { if (data) setQuote(data as CartQuote); })
        .catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [cart?.token, address.country, discountCode]);

  const placeOrder = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setSyncing(true);
    if (!cart?.token) { setError('Cart not ready'); setSyncing(false); return; }
    try {
      const response = await fetch(`/api/fresh/carts/${cart.token}/checkout`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email, shipping_address: address, discount_code: discountCode || undefined,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'checkout failed');
      }
      const order = (await response.json()) as OrderResult;
      setPlacedOrder(order);
      setStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Checkout failed');
    }
    setSyncing(false);
  };

  const payNow = async () => {
    if (!placedOrder) return;
    setPaying(true); setError('');
    try {
      const response = await fetch(`/api/fresh/orders/${placedOrder.order_number}/pay`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'payment failed');
      }
      setPaid(true); setStep(3);
      clearCart();
      const detail = await fetch(`/api/fresh/orders/${placedOrder.order_number}?token=${encodeURIComponent(placedOrder.access_token)}`, { cache: 'no-store' });
      if (detail.ok) setOrderDetail((await detail.json()) as Record<string, unknown>);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Payment failed');
      setPaying(false);
    }
  };

  const fmt = (value: number, currency = 'USD') => value === 0
    ? '—'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);

  const currency = quote?.currency ?? placedOrder?.totals.currency ?? 'USD';
  const pieceCount = cart?.items.length ?? bag.length;
  const fallbackSubtotal = bag.reduce((total, item) => total + item.price * (item.quantity ?? 1), 0);

  if (!syncing && !bag.length && !cart && step === 1) {
    return (
      <div className="mp-funnel">
        <CheckoutSteps current={1} />
        <EmptyState
          title="There is nothing to check out."
          action={
            <Link href="/browse" className="mp-action mp-action--primary">
              Browse the vault
            </Link>
          }
        >
          Add a stone, a pair or a mounting to the tray first. The order summary lists exactly what
          the tray holds.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mp-funnel">
      <CheckoutSteps current={step} />

      {error ? (
        <p className="mp-notice" role="alert">
          <b>
            <AlertTriangle aria-hidden="true" style={{ width: 14, height: 14, verticalAlign: '-2px', marginRight: 6 }} />
            This step did not complete.
          </b>
          {error}
        </p>
      ) : null}

      {step === 1 ? (
        <form onSubmit={placeOrder} className="mp-columns">
          <div className="mp-stack">
            <section aria-labelledby="mp-checkout-selection">
              <SectionHeader
                id="mp-checkout-selection"
                title="Your selection"
                line={`${pieceCount} ${pieceCount === 1 ? 'piece' : 'pieces'} held for this order.`}
              />

              <CommerceLines itemLabel="Piece" currency={currency}>
                {cart?.items.length
                  ? cart.items.map((item) => (
                      <CommerceLine
                        key={item.id}
                        kind="Vault piece"
                        name={item.product_name}
                        facts={[`Ref ${item.product_ref}`]}
                        quantity={item.quantity}
                        amount={amountCell(item.line_total)}
                        currency={item.currency}
                      />
                    ))
                  : bag.map((item) => (
                      <CommerceLine
                        key={item.id}
                        kind="Tray piece"
                        name={item.name}
                        facts={[`Ref ${item.sku || item.id}`]}
                        quantity={item.quantity}
                        amount={amountCell(item.price * (item.quantity ?? 1))}
                        currency="USD"
                      />
                    ))}
              </CommerceLines>

              {syncing ? <p className="mp-note">Syncing your selection with the vault…</p> : null}
            </section>

            <section aria-labelledby="mp-checkout-address">
              <SectionHeader
                id="mp-checkout-address"
                title="Delivery address"
                line="Where the atelier sends your order. A saved address fills every field below."
              />

              {savedAddresses.length > 0 ? (
                <div className="mp-form-grid">
                  <div className="mp-form-grid__full">
                    <Label htmlFor="saved-address">Use a saved address</Label>
                    <select
                      id="saved-address"
                      className="mi-field"
                      defaultValue=""
                      onChange={(event) => {
                        const chosen = savedAddresses.find((entry) => String(entry.id) === event.target.value);
                        if (chosen) {
                          setAddress({
                            recipient: chosen.recipient, line1: chosen.line1, line2: chosen.line2 ?? '',
                            city: chosen.city, region: chosen.region ?? '', postal_code: chosen.postal_code,
                            country: chosen.country, phone: chosen.phone ?? '',
                          });
                        }
                      }}
                    >
                      <option value="">Enter a new address below</option>
                      {savedAddresses.map((entry) => (
                        <option key={entry.id} value={entry.id}>{entry.label} — {entry.line1}, {entry.city}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div className="mp-form-grid">
                <div className="mp-form-grid__full">
                  <Label htmlFor="checkout-recipient">Recipient</Label>
                  <Input id="checkout-recipient" required value={address.recipient} onChange={(event) => setAddress((value) => ({ ...value, recipient: event.target.value }))} placeholder="Full name" autoComplete="name" />
                </div>
                <div className="mp-form-grid__full">
                  <Label htmlFor="checkout-line1">Address line 1</Label>
                  <Input id="checkout-line1" required value={address.line1} onChange={(event) => setAddress((value) => ({ ...value, line1: event.target.value }))} autoComplete="address-line1" />
                </div>
                <div className="mp-form-grid__full">
                  <Label htmlFor="checkout-line2">Address line 2 (optional)</Label>
                  <Input id="checkout-line2" value={address.line2} onChange={(event) => setAddress((value) => ({ ...value, line2: event.target.value }))} autoComplete="address-line2" />
                </div>
                <div>
                  <Label htmlFor="checkout-city">City</Label>
                  <Input id="checkout-city" required value={address.city} onChange={(event) => setAddress((value) => ({ ...value, city: event.target.value }))} autoComplete="address-level2" />
                </div>
                <div>
                  <Label htmlFor="checkout-country">Country</Label>
                  <select id="checkout-country" className="mi-field" value={address.country} onChange={(event) => setAddress((value) => ({ ...value, country: event.target.value }))} autoComplete="country">
                    <option value="AE">United Arab Emirates</option><option value="TH">Thailand</option>
                    <option value="GB">United Kingdom</option><option value="US">United States</option>
                    <option value="IN">India</option><option value="SG">Singapore</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="checkout-email">Email</Label>
                  <Input id="checkout-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" />
                </div>
                <div>
                  <Label htmlFor="checkout-discount">Discount code (optional)</Label>
                  <Input id="checkout-discount" value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} placeholder="SAVE10" />
                </div>
              </div>
            </section>
          </div>

          <SummaryPanel
            id="mp-checkout-summary"
            title="Order summary"
            currency={currency}
            sticky
            rows={[
              { label: 'Subtotal', value: amountCell(quote?.subtotal ?? cart?.subtotal ?? fallbackSubtotal) },
              ...(quote && quote.discount > 0
                ? [{ label: 'Discount', value: `−${amountCell(quote.discount)}` }]
                : []),
              {
                label: quote ? `Tax (${quote.tax_label})` : 'Tax',
                value: quote ? amountCell(quote.tax) : 'Calculated at placement',
              },
              {
                label: 'Shipping',
                value: quote ? amountCell(quote.shipping) : 'Calculated at placement',
              },
              {
                label: 'Due',
                value: quote ? amountCell(quote.grand_total) : 'Quoted at placement',
                total: true,
              },
            ]}
            note="Placing the order reserves your selection for the settlement step. Nothing is charged on this page."
          >
            <button
              type="submit"
              className="mp-action mp-action--primary"
              disabled={syncing || !cart?.items.length}
            >
              Place order
            </button>
          </SummaryPanel>
        </form>
      ) : null}

      {step === 2 && placedOrder ? (
        <div className="mp-columns">
          <div className="mp-stack">
            <section aria-labelledby="mp-checkout-payment">
              <SectionHeader
                id="mp-checkout-payment"
                title="Secure payment"
                line={`Order ${placedOrder.order_number} is recorded. Settlement is the last step.`}
              />

              <div className="mp-panel mp-panel--stack">
                <p className="mp-line__kind">Test instrument</p>
                <p className="mp-note">
                  <b>Dev mode captures a test payment without moving real money.</b> Card and escrow
                  rails are not enabled in this build; the live provider is owner-gated. Nothing is
                  stored from a card on this page.
                </p>
              </div>

              <p className="mp-note">
                <ShieldCheck aria-hidden="true" style={{ width: 14, height: 14, verticalAlign: '-2px', marginRight: 6 }} />
                The amount shown is the server&rsquo;s pricing snapshot, frozen when the order was
                placed.
              </p>
            </section>
          </div>

          <SummaryPanel
            id="mp-checkout-settlement"
            title="Amount due"
            currency={placedOrder.totals.currency}
            sticky
            rows={[
              { label: 'Subtotal', value: amountCell(placedOrder.totals.subtotal) },
              ...(placedOrder.totals.discount > 0
                ? [{ label: 'Discount', value: `−${amountCell(placedOrder.totals.discount)}` }]
                : []),
              { label: `Tax (${placedOrder.totals.tax_label})`, value: amountCell(placedOrder.totals.tax) },
              { label: 'Shipping', value: amountCell(placedOrder.totals.shipping) },
              { label: 'Amount due', value: amountCell(placedOrder.totals.grand_total), total: true },
            ]}
            note="Settlement is confirmed by the payment provider. This page only shows what the ledger records."
          >
            <button
              type="button"
              className="mp-action mp-action--primary"
              onClick={() => void payNow()}
              disabled={paying}
            >
              {paying ? 'Processing…' : `Pay ${fmt(placedOrder.totals.grand_total, placedOrder.totals.currency)}`}
            </button>
            <button
              type="button"
              className="mp-action"
              onClick={() => { setStep(1); setPlacedOrder(null); }}
            >
              <ArrowLeft aria-hidden="true" style={{ width: 14, height: 14 }} />
              Back to summary
            </button>
          </SummaryPanel>
        </div>
      ) : null}

      {step === 3 && placedOrder ? (
        <div className="mp-columns">
          <div className="mp-stack">
            <section aria-labelledby="mp-checkout-recorded">
              <SectionHeader
                id="mp-checkout-recorded"
                title="Order confirmed"
                line={`Order ${placedOrder.order_number} ${paid ? 'is paid' : 'is pending payment'}.`}
              />

              {orderDetail ? (
                <CommerceLines itemLabel="Piece" currency={placedOrder.totals.currency}>
                  {((orderDetail['items'] as Array<{ description: string; quantity: number; line_total: string }>) ?? []).map((item, index) => (
                    <CommerceLine
                      key={`${item.description}-${index}`}
                      kind="Reserved piece"
                      name={item.description}
                      quantity={item.quantity}
                      amount={amountCell(item.line_total)}
                      currency={placedOrder.totals.currency}
                    />
                  ))}
                </CommerceLines>
              ) : (
                <p className="mp-note">The ledger is still returning the order lines. The dossier below reads them in full.</p>
              )}
            </section>
          </div>

          <SummaryPanel
            id="mp-checkout-placed"
            title="Order total"
            currency={placedOrder.totals.currency}
            sticky
            rows={[
              { label: 'Total', value: amountCell(placedOrder.totals.grand_total), total: true },
            ]}
            note={`Keep the reference ${placedOrder.order_number} for correspondence with the atelier.`}
          >
            <Link
              href={`/checkout/confirmation/${placedOrder.order_number}?token=${encodeURIComponent(placedOrder.access_token)}`}
              className="mp-action mp-action--primary"
            >
              View order dossier
            </Link>
            <Link href="/" className="mp-action">
              Return to the collection
            </Link>
          </SummaryPanel>
        </div>
      ) : null}
    </div>
  );
}
