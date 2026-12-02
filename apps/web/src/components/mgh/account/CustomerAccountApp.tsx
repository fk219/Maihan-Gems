'use client';

/**
 * apps/web/src/components/mgh/account/CustomerAccountApp.tsx
 *
 * The server page is a shell around this island; this file owns the signed-in
 * account atelier and the signed-out door on `/account/**`.
 *
 * Phase 4 moved the presentation onto the storefront page theme:
 *
 *   signed in   PageShell + PageMasthead, a section rail (segmented on a
 *               phone, vertical from 1024) and panels built from the shared
 *               primitives, EmptyState and the order row's CommerceLine.
 *   signed out  the one AuthShell, with the same three recovery modes the
 *               route has always served in place: sign in, register, reset.
 *
 * Every network call, endpoint, payload, state transition and redirect is the
 * one the component shipped with. Nothing here mutates a session except the
 * explicit sign-out button.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { CommerceLine } from '@/components/commerce/CommerceLine.js';
import { amountCell } from '@/components/commerce/money.js';
import { AuthShell } from '@/components/auth/AuthShell.js';
import { Button } from '@/components/system/Button.js';
import { EmptyState } from '@/components/system/EmptyState.js';
import { Input } from '@/components/system/Input.js';
import { Label } from '@/components/system/Label.js';
import { Notice } from '@/components/system/Notice.js';
import { PageMasthead } from '@/components/system/PageMasthead.js';
import { PageShell } from '@/components/system/PageShell.js';
import { SectionHeader } from '@/components/system/SectionHeader.js';
import { useStorefront } from '@/components/mgh/providers/StorefrontProvider';

interface Customer {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email_verified_at: string | null;
}
interface AddressRow {
  id: number; label: string; recipient: string; line1: string; line2: string | null;
  city: string; region: string | null; postal_code: string; country: string;
  phone: string | null; is_default: boolean;
}
interface OrderRow {
  order_number: string;
  status: string;
  currency: string;
  grand_total: string;
  placed_at: string;
  item_count: number;
}
interface SavedPieces {
  gemstones: Array<{ ref: string; slug: string; name: string; variety: string }>;
  settings: Array<{ ref: string; name: string; jewellery_type: string }>;
}

const SECTIONS = [
  { key: '', label: 'Overview' },
  { key: 'orders', label: 'Orders' },
  { key: 'saved', label: 'Wishlist' },
  { key: 'addresses', label: 'Addresses' },
  { key: 'settings', label: 'Profile' },
] as const;

interface AddressForm {
  label: string;
  recipient: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  phone: string;
  is_default: boolean;
}

const EMPTY_ADDRESS: AddressForm = {
  label: 'Home',
  recipient: '',
  line1: '',
  line2: '',
  city: '',
  region: '',
  postal_code: '',
  country: 'AE',
  phone: '',
  is_default: false,
};

const statusLabel = (status: string): string => status.replaceAll('_', ' ').toLowerCase();

const placedDate = (value: string): string => new Date(value).toLocaleDateString('en-GB');

const greeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

export function CustomerAccountApp({ subPath }: { subPath: string[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const section = subPath[0] || '';
  const { favorites, replaceFavorites } = useStorefront();

  const [me, setMe] = useState<Customer | null | undefined>(undefined);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [saved, setSaved] = useState<SavedPieces | null>(null);
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [addressForm, setAddressForm] = useState<AddressForm>({ ...EMPTY_ADDRESS });
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [profile, setProfile] = useState({ first_name: '', last_name: '', phone: '' });
  const navRef = useRef<HTMLUListElement>(null);

  /* The section rail is a segmented control on a phone. With five sections it
     scrolls, so the current one is brought into view instead of leaving a
     deep-linked section off screen. Desktop has no overflow, so this is a
     no-op there. */
  useEffect(() => {
    const list = navRef.current;
    if (list === null) return;
    if (list.scrollWidth <= list.clientWidth) return;
    const active = list.querySelector<HTMLElement>('[aria-current="page"]');
    if (active === null) return;
    const listBox = list.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const delta = activeBox.left - listBox.left;
    list.scrollLeft = Math.max(
      0,
      list.scrollLeft + delta - (list.clientWidth - activeBox.width) / 2,
    );
  }, [section, me]);

  const loadMe = useCallback(async () => {
    try {
      const response = await fetch('/api/fresh/auth/me', { cache: 'no-store' });
      if (response.status === 401) { setMe(null); return; }
      const data = (await response.json()) as { customer?: Customer };
      const customer = data.customer ?? null;
      setMe(customer);
      if (customer) setProfile({ first_name: customer.first_name ?? '', last_name: customer.last_name ?? '', phone: customer.phone ?? '' });
    } catch {
      setMe(null);
    }
  }, []);

  const loadData = useCallback(async () => {
    const [ordersRes, savedRes, addressesRes] = await Promise.all([
      fetch('/api/fresh/auth/orders', { cache: 'no-store' }),
      fetch('/api/fresh/auth/favourites', { cache: 'no-store' }),
      fetch('/api/fresh/auth/addresses', { cache: 'no-store' }),
    ]);
    if (ordersRes.ok) setOrders((await ordersRes.json()) as OrderRow[]);
    if (savedRes.ok) setSaved((await savedRes.json()) as SavedPieces);
    if (addressesRes.ok) setAddresses((await addressesRes.json()) as AddressRow[]);
  }, []);

  useEffect(() => { void loadMe(); }, [loadMe]);

  useEffect(() => {
    const token = searchParams.get('verify');
    if (!token) return;
    void (async () => {
      const response = await fetch('/api/fresh/auth/verify-email', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (response.ok) { setNotice('Email verified — thank you.'); await loadMe(); }
      else {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Verification failed');
      }
    })();
  }, [searchParams, loadMe]);
  useEffect(() => { if (me) void loadData(); }, [me, loadData]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    const response = await fetch('/api/fresh-auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (response.ok) { setPassword(''); await loadMe(); router.push('/account'); }
    else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Invalid email or password');
    }
    setBusy(false);
  };

  const register = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    const response = await fetch('/api/fresh-auth/register', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, first_name: firstName.trim() || undefined, last_name: lastName.trim() || undefined }),
    });
    if (response.ok) {
      const data = (await response.json().catch(() => ({}))) as { dev_verification_token?: string };
      if (data.dev_verification_token) setDevVerifyToken(data.dev_verification_token);
      setPassword(''); await loadMe(); router.push('/account');
    } else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Could not create the account');
    }
    setBusy(false);
  };

  const requestReset = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const response = await fetch('/api/fresh-auth/request-reset', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string; dev_token?: string };
    if (!response.ok) setError(data.error ?? 'Could not request a reset');
    else {
      setNotice('If that address is registered, a reset token has been issued.');
      if (data.dev_token) setResetToken(data.dev_token);
    }
    setBusy(false);
  };

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    const response = await fetch('/api/fresh/auth/reset', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: resetToken.trim(), password: newPassword }),
    });
    if (response.ok) {
      setNotice('Password updated — sign in with the new password.');
      setNewPassword('');
      router.push('/account/login');
    } else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Reset failed');
    }
    setBusy(false);
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const response = await fetch('/api/fresh/auth/change-password', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    });
    if (response.ok) { setCurrentPassword(''); setNewPassword(''); setNotice('Password updated.'); }
    else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Could not change the password');
    }
    setBusy(false);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const response = await fetch('/api/fresh/auth/me', {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (response.ok) { setNotice('Profile saved.'); await loadMe(); }
    else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Could not save the profile');
    }
    setBusy(false);
  };

  const syncTray = async () => {
    setBusy(true); setError(''); setNotice('');
    const response = await fetch('/api/fresh/auth/favourites', {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refs: favorites }),
    });
    if (response.ok) { setSaved((await response.json()) as SavedPieces); setNotice('Saved tray synced to your account.'); }
    else setError('Could not sync the tray');
    setBusy(false);
  };

  const loadTray = () => {
    if (!saved) return;
    replaceFavorites([...saved.gemstones.map((piece) => piece.ref), ...saved.settings.map((piece) => piece.ref)]);
    setNotice('Saved pieces loaded onto this device.');
  };

  const resendVerification = async () => {
    setBusy(true); setError(''); setNotice('');
    const response = await fetch('/api/fresh/auth/resend-verification', { method: 'POST' });
    const data = (await response.json().catch(() => ({}))) as { error?: string; dev_token?: string };
    if (response.ok) {
      setNotice('Verification email queued.');
      if (data.dev_token) setDevVerifyToken(data.dev_token);
    } else setError(data.error ?? 'Could not resend the verification email');
    setBusy(false);
  };

  const saveAddress = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const response = await fetch(editingAddressId ? `/api/fresh/auth/addresses/${editingAddressId}` : '/api/fresh/auth/addresses', {
      method: editingAddressId ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(addressForm),
    });
    if (response.ok) {
      setAddressForm({ ...EMPTY_ADDRESS });
      setEditingAddressId(null);
      await loadData();
      setNotice(editingAddressId ? 'Address updated.' : 'Address saved.');
    } else {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Could not save the address');
    }
    setBusy(false);
  };

  const startEditAddress = (address: AddressRow) => {
    setEditingAddressId(address.id);
    setAddressForm({
      label: address.label,
      recipient: address.recipient,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      region: address.region ?? '',
      postal_code: address.postal_code,
      country: address.country,
      phone: address.phone ?? '',
      is_default: address.is_default,
    });
    setError('');
    setNotice('');
  };

  const cancelEditAddress = () => {
    setEditingAddressId(null);
    setAddressForm({ ...EMPTY_ADDRESS });
  };

  const removeAddress = async (id: number) => {
    await fetch(`/api/fresh/auth/addresses/${id}`, { method: 'DELETE' });
    await loadData();
  };

  const makeDefaultAddress = async (id: number) => {
    await fetch(`/api/fresh/auth/addresses/${id}/default`, { method: 'POST' });
    await loadData();
  };

  const logout = async () => {
    await fetch('/api/fresh-auth/logout', { method: 'POST' });
    setMe(null);
    router.push('/account/login');
  };

  const savedCount = (saved?.gemstones.length ?? 0) + (saved?.settings.length ?? 0);
  const displayName = me
    ? me.first_name ? `${me.first_name}${me.last_name ? ` ${me.last_name}` : ''}` : me.email
    : '';
  const verified = me?.email_verified_at != null;

  /* ── signed out: the one AuthShell, with the route's three modes ────────── */

  if (me === null) {
    const mode = section === 'register' ? 'register' : section === 'reset' ? 'reset' : 'login';
    const title = mode === 'register'
      ? 'Open a client account'
      : mode === 'reset'
        ? 'Reset your password'
        : 'Welcome back';
    const description = mode === 'register'
      ? 'Keep your orders, saved pieces and addresses in one place.'
      : mode === 'reset'
        ? 'Choose a new password for your account.'
        : 'Enter the atelier to review your portfolio.';

    return (
      <AuthShell
        surface="Client access"
        eyebrow="Client access"
        title={title}
        description={description}
        footer={
          mode === 'login' ? (
            <span>
              New to Maihan Gems? <Link href="/account/register">Create an account</Link>
            </span>
          ) : (
            <span>
              Already have an account? <Link href="/account/login">Sign in</Link>
            </span>
          )
        }
      >
        <form
          onSubmit={mode === 'register' ? register : mode === 'reset' ? resetPassword : login}
          className="mh-auth__form"
        >
          {mode === 'register' ? (
            <>
              <div className="mh-auth__field">
                <Label htmlFor="client-first-name">First name</Label>
                <Input
                  id="client-first-name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="First name"
                  autoComplete="given-name"
                />
              </div>
              <div className="mh-auth__field">
                <Label htmlFor="client-last-name">Last name</Label>
                <Input
                  id="client-last-name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  placeholder="Last name"
                  autoComplete="family-name"
                />
              </div>
            </>
          ) : null}

          {mode !== 'reset' ? (
            <>
              <div className="mh-auth__field">
                <Label htmlFor="client-email">Email</Label>
                <Input
                  id="client-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
              {mode === 'login' ? (
                <div className="mh-auth__field">
                  <Label htmlFor="client-password">Password</Label>
                  <Input
                    id="client-password"
                    type="password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Your password"
                    autoComplete="current-password"
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {mode === 'register' ? (
            <div className="mh-auth__field">
              <Label htmlFor="client-new-password">Password</Label>
              <Input
                id="client-new-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </div>
          ) : null}

          {mode === 'reset' ? (
            <>
              <div className="mh-auth__field">
                <Label htmlFor="client-reset-token">Reset token</Label>
                <Input
                  id="client-reset-token"
                  value={resetToken}
                  onChange={(event) => setResetToken(event.target.value)}
                  placeholder="Token from the email"
                />
              </div>
              <div className="mh-auth__field">
                <Label htmlFor="client-reset-password">New password</Label>
                <Input
                  id="client-reset-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
              </div>
            </>
          ) : null}

          {error ? <Notice>{error}</Notice> : null}
          {notice ? <Notice tone="positive">{notice}</Notice> : null}

          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Working…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Set new password' : 'Sign in'}
          </Button>
        </form>

        {mode === 'login' ? (
          <form onSubmit={requestReset} className="mh-auth__form">
            <p className="mh-auth__hint">
              Need a reset token? We will send one to the address above.
            </p>
            <div className="mh-auth__field">
              <Label htmlFor="client-reset-email">Your account email</Label>
              <Input
                id="client-reset-email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <Button type="submit" variant="secondary" disabled={busy || !email.trim()}>
              Send a reset link
            </Button>
          </form>
        ) : null}

        <p className="mh-auth__links">
          <Link href="/account/reset">Forgot password?</Link>
        </p>
      </AuthShell>
    );
  }

  /* ── reading the session ────────────────────────────────────────────────── */

  if (me === undefined) {
    return (
      <PageShell>
        <PageMasthead
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Account' }]}
          eyebrow="Client atelier"
          title="Your account"
          description="A moment while the atelier fetches your record."
        />
        <p className="mp-note" role="status" aria-live="polite">
          Opening your portfolio…
        </p>
      </PageShell>
    );
  }

  /* ── the signed-in atelier ──────────────────────────────────────────────── */

  const orderCurrencies = [...new Set(orders.map((order) => order.currency))];
  const savedRows = [
    ...(saved?.gemstones ?? []).map((piece) => ({
      key: `gem-${piece.ref}`,
      kind: 'Loose stone',
      name: piece.name,
      meta: `${piece.ref} · ${piece.variety}`,
      href: `/products/${piece.slug}`,
    })),
    ...(saved?.settings ?? []).map((piece) => ({
      key: `set-${piece.ref}`,
      kind: 'Setting',
      name: piece.name,
      meta: `${piece.ref} · ${piece.jewellery_type}`,
      href: `/settings/${piece.ref}`,
    })),
  ];

  return (
    <PageShell>
      <PageMasthead
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Account' }]}
        eyebrow="Client atelier"
        title={`${greeting()}, ${displayName}`}
        description={`Signed in as ${me.email}. ${verified ? 'Your email is verified.' : 'Your email is awaiting verification.'}`}
        action={
          <>
            <Link className="mp-action mp-action--primary" href="/browse">
              Browse the vault
            </Link>
            <Button type="button" variant="secondary" onClick={() => void logout()}>
              Sign out
            </Button>
          </>
        }
        meta={
          <>
            <span><strong>{orders.length}</strong> orders</span>
            <span><strong>{savedCount}</strong> saved pieces</span>
            <span><strong>{addresses.length}</strong> delivery addresses</span>
          </>
        }
      />

      {!verified ? (
        <section className="mp-panel" aria-labelledby="account-verify-title">
          <h2 className="mp-panel__title" id="account-verify-title">
            Verify your email
          </h2>
          <p className="mp-note">
            Confirm {me.email} to secure your account and order correspondence.
          </p>
          <div className="mp-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void resendVerification()}
              disabled={busy}
            >
              Resend verification
            </Button>
          </div>
          {devVerifyToken ? (
            <p className="mp-note">
              Development token: <code>{devVerifyToken}</code>
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="mp-account">
        <nav className="mp-account-nav" aria-label="Account sections">
          <p className="mp-account-nav__label">Account</p>
          <ul ref={navRef}>
            {SECTIONS.map((item) => (
              <li key={item.key || 'overview'}>
                <Link
                  href={`/account${item.key ? `/${item.key}` : ''}`}
                  className="mp-account-nav__link"
                  aria-current={section === item.key ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mp-account__body">
          {notice ? <Notice tone="positive">{notice}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}

          {section === '' ? (
            <>
              <section aria-labelledby="account-recent-title">
                <SectionHeader
                  id="account-recent-title"
                  title="Recent orders"
                  line="The last movements in your ledger."
                  action={
                    <Link className="mp-action" href="/account/orders">
                      All orders
                    </Link>
                  }
                />
                {orders.length === 0 ? (
                  <EmptyState
                    title="No orders yet"
                    action={
                      <Link className="mp-action" href="/browse">
                        Browse the vault
                      </Link>
                    }
                  >
                    <p>Your first acquisition will appear here.</p>
                  </EmptyState>
                ) : (
                  <OrderRows orders={orders.slice(0, 4)} currencies={orderCurrencies} />
                )}
              </section>

              <section aria-labelledby="account-details-title">
                <SectionHeader
                  id="account-details-title"
                  title="Your details"
                  line="The name and correspondence held on your record."
                  action={
                    <Link className="mp-action" href="/account/settings">
                      Edit profile
                    </Link>
                  }
                />
                <div className="mp-panel">
                  <dl className="mp-deflist">
                    <div>
                      <dt>Name</dt>
                      <dd>{displayName}</dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>{me.email}</dd>
                    </div>
                    <div>
                      <dt>Verification</dt>
                      <dd>{verified ? 'Verified' : 'Awaiting verification'}</dd>
                    </div>
                    <div>
                      <dt>Saved pieces</dt>
                      <dd>{savedCount}</dd>
                    </div>
                  </dl>
                </div>
              </section>
            </>
          ) : null}

          {section === 'orders' ? (
            <section aria-labelledby="account-orders-title">
              <SectionHeader
                id="account-orders-title"
                title="Orders"
                line="Every order recorded against this account."
              />
              {orders.length === 0 ? (
                <EmptyState
                  title="No orders on this account yet"
                  action={
                    <Link className="mp-action" href="/browse">
                      Explore the vault
                    </Link>
                  }
                >
                  <p>Explore the vault to begin your collection.</p>
                </EmptyState>
              ) : (
                <OrderRows orders={orders} currencies={orderCurrencies} />
              )}
            </section>
          ) : null}

          {section === 'saved' ? (
            <>
              <section aria-labelledby="account-wishlist-title">
                <SectionHeader
                  id="account-wishlist-title"
                  title="Wishlist"
                  line="Pieces saved to your account."
                  action={
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void syncTray()}
                      disabled={busy}
                    >
                      Sync this device’s tray
                    </Button>
                  }
                />
                {saved === null ? (
                  <p className="mp-note" role="status" aria-live="polite">
                    Reading your saved pieces…
                  </p>
                ) : savedRows.length === 0 ? (
                  <EmptyState
                    title="Nothing saved yet"
                    action={
                      <Link className="mp-action" href="/browse">
                        Browse the vault
                      </Link>
                    }
                  >
                    <p>Save pieces from the vault, then sync your tray.</p>
                  </EmptyState>
                ) : (
                  <ul className="mp-taxon-list">
                    {savedRows.map((piece) => (
                      <li key={piece.key}>
                        <Link className="mp-taxon mp-taxon--wide" href={piece.href}>
                          <span className="mp-taxon__name">{piece.name}</span>
                          <span className="mp-taxon__meta">
                            {piece.kind} · {piece.meta}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="account-tray-title">
                <SectionHeader
                  id="account-tray-title"
                  title="This device’s tray"
                  line="Browser-level favourites, held on this device only."
                />
                <div className="mp-panel">
                  <p className="mp-note">
                    {favorites.length === 0
                      ? 'Empty.'
                      : `${favorites.length} piece${favorites.length === 1 ? '' : 's'} held on this device.`}
                  </p>
                  <div className="mp-actions">
                    <Button type="button" variant="secondary" onClick={loadTray} disabled={saved === null}>
                      Load onto this device
                    </Button>
                    <Link className="mp-action" href="/favorites">
                      Open favourites
                    </Link>
                  </div>
                </div>
              </section>
            </>
          ) : null}

          {section === 'addresses' ? (
            <>
              <section aria-labelledby="account-addresses-title">
                <SectionHeader
                  id="account-addresses-title"
                  title="Addresses"
                  line={`${addresses.length} delivery ${addresses.length === 1 ? 'destination' : 'destinations'} on file.`}
                />
                {addresses.length === 0 ? (
                  <EmptyState
                    title="No addresses yet"
                    action={
                      <a className="mp-action" href="#address-form">
                        Add an address
                      </a>
                    }
                  >
                    <p>Add one for a faster checkout.</p>
                  </EmptyState>
                ) : (
                  <ul className="mp-address-list">
                    {addresses.map((address) => (
                      <li key={address.id} className="mp-panel mp-address">
                        <div>
                          <p className="mp-address__label">
                            {address.label}
                            {address.is_default ? <span className="mp-chip">Default</span> : null}
                          </p>
                          <p className="mp-address__name">{address.recipient}</p>
                          <p className="mp-note">
                            {address.line1}
                            {address.line2 ? `, ${address.line2}` : ''} · {address.postal_code}{' '}
                            {address.city} · {address.country}
                            {address.phone ? ` · ${address.phone}` : ''}
                          </p>
                        </div>
                        <div className="mp-actions">
                          {!address.is_default ? (
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => void makeDefaultAddress(address.id)}
                            >
                              Make default
                            </Button>
                          ) : null}
                          <Button type="button" variant="secondary" onClick={() => startEditAddress(address)}>
                            Edit
                          </Button>
                          <Button type="button" variant="danger" onClick={() => void removeAddress(address.id)}>
                            Remove
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="account-address-form-title" id="address-form">
                <SectionHeader
                  id="account-address-form-title"
                  title={editingAddressId ? 'Edit address' : 'Add an address'}
                  line={editingAddressId ? 'Update this delivery destination.' : 'Stored for future checkouts.'}
                  action={
                    editingAddressId ? (
                      <Button type="button" variant="quiet" onClick={cancelEditAddress}>
                        Cancel
                      </Button>
                    ) : undefined
                  }
                />
                <form onSubmit={saveAddress} className="mp-panel">
                  <div className="mp-form-grid">
                    <div>
                      <Label htmlFor="address-label">Label</Label>
                      <Input id="address-label" value={addressForm.label} onChange={(event) => setAddressForm((value) => ({ ...value, label: event.target.value }))} placeholder="Home" />
                    </div>
                    <div>
                      <Label htmlFor="address-recipient">Recipient</Label>
                      <Input id="address-recipient" value={addressForm.recipient} required onChange={(event) => setAddressForm((value) => ({ ...value, recipient: event.target.value }))} placeholder="Full name" autoComplete="name" />
                    </div>
                    <div className="mp-form-grid__full">
                      <Label htmlFor="address-line1">Address line 1</Label>
                      <Input id="address-line1" value={addressForm.line1} required onChange={(event) => setAddressForm((value) => ({ ...value, line1: event.target.value }))} autoComplete="address-line1" />
                    </div>
                    <div className="mp-form-grid__full">
                      <Label htmlFor="address-line2">Address line 2</Label>
                      <Input id="address-line2" value={addressForm.line2} onChange={(event) => setAddressForm((value) => ({ ...value, line2: event.target.value }))} placeholder="Optional" autoComplete="address-line2" />
                    </div>
                    <div>
                      <Label htmlFor="address-city">City</Label>
                      <Input id="address-city" value={addressForm.city} required onChange={(event) => setAddressForm((value) => ({ ...value, city: event.target.value }))} autoComplete="address-level2" />
                    </div>
                    <div>
                      <Label htmlFor="address-region">Region</Label>
                      <Input id="address-region" value={addressForm.region} onChange={(event) => setAddressForm((value) => ({ ...value, region: event.target.value }))} placeholder="Optional" autoComplete="address-level1" />
                    </div>
                    <div>
                      <Label htmlFor="address-postal">Postal code</Label>
                      <Input id="address-postal" value={addressForm.postal_code} required onChange={(event) => setAddressForm((value) => ({ ...value, postal_code: event.target.value }))} autoComplete="postal-code" />
                    </div>
                    <div>
                      <Label htmlFor="address-country">Country</Label>
                      <Input id="address-country" value={addressForm.country} required maxLength={2} onChange={(event) => setAddressForm((value) => ({ ...value, country: event.target.value.toUpperCase() }))} placeholder="AE" autoComplete="country" />
                    </div>
                    <div className="mp-form-grid__full">
                      <Label htmlFor="address-phone">Phone</Label>
                      <Input id="address-phone" value={addressForm.phone} onChange={(event) => setAddressForm((value) => ({ ...value, phone: event.target.value }))} placeholder="Optional" autoComplete="tel" />
                    </div>
                  </div>
                  <div className="mp-panel__foot">
                    <label className="mp-check">
                      <input
                        type="checkbox"
                        checked={addressForm.is_default}
                        onChange={(event) => setAddressForm((value) => ({ ...value, is_default: event.target.checked }))}
                      />
                      Make this my default address
                    </label>
                  </div>
                  <div className="mp-actions mp-panel__foot">
                    <Button type="submit" variant="primary" disabled={busy}>
                      {editingAddressId ? 'Update address' : 'Save address'}
                    </Button>
                  </div>
                </form>
              </section>
            </>
          ) : null}

          {section === 'settings' ? (
            <>
              <section aria-labelledby="account-profile-title">
                <SectionHeader
                  id="account-profile-title"
                  title="Profile"
                  line="Your details on the ledger."
                />
                <form onSubmit={saveProfile} className="mp-panel">
                  <div className="mp-form-grid">
                    <div>
                      <Label htmlFor="account-profile-first">First name</Label>
                      <Input id="account-profile-first" value={profile.first_name} onChange={(event) => setProfile((value) => ({ ...value, first_name: event.target.value }))} placeholder="First name" autoComplete="given-name" />
                    </div>
                    <div>
                      <Label htmlFor="account-profile-last">Last name</Label>
                      <Input id="account-profile-last" value={profile.last_name} onChange={(event) => setProfile((value) => ({ ...value, last_name: event.target.value }))} placeholder="Last name" autoComplete="family-name" />
                    </div>
                    <div className="mp-form-grid__full">
                      <Label htmlFor="account-profile-phone">Phone</Label>
                      <Input id="account-profile-phone" value={profile.phone} onChange={(event) => setProfile((value) => ({ ...value, phone: event.target.value }))} placeholder="Optional" autoComplete="tel" />
                    </div>
                  </div>
                  <div className="mp-actions mp-panel__foot">
                    <Button type="submit" variant="primary" disabled={busy}>
                      Save profile
                    </Button>
                  </div>
                </form>
              </section>

              <section aria-labelledby="account-security-title">
                <SectionHeader
                  id="account-security-title"
                  title="Password"
                  line="Change the password used to enter the atelier."
                />
                <form onSubmit={changePassword} className="mp-panel">
                  <div className="mp-form-grid">
                    <div>
                      <Label htmlFor="account-current-password">Current password</Label>
                      <Input id="account-current-password" type="password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" />
                    </div>
                    <div>
                      <Label htmlFor="account-new-password">New password</Label>
                      <Input id="account-new-password" type="password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" />
                    </div>
                  </div>
                  <div className="mp-actions mp-panel__foot">
                    <Button type="submit" variant="primary" disabled={busy}>
                      Update password
                    </Button>
                  </div>
                </form>
              </section>

              <section aria-labelledby="account-record-title">
                <SectionHeader
                  id="account-record-title"
                  title="Account"
                  line="The identity behind this record."
                />
                <div className="mp-panel">
                  <dl className="mp-deflist">
                    <div>
                      <dt>Email</dt>
                      <dd>{me.email}</dd>
                    </div>
                    <div>
                      <dt>Verification</dt>
                      <dd>{verified ? 'Verified' : 'Awaiting verification'}</dd>
                    </div>
                  </dl>
                  <div className="mp-actions mp-panel__foot">
                    <Button type="button" variant="secondary" onClick={() => void logout()}>
                      Sign out
                    </Button>
                  </div>
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </PageShell>
  );
}

/**
 * Order history reads as the cart reads: the same tray, kind label, name,
 * facts line and tabular amount. The row is one link, so the account and the
 * funnel behave the same way too.
 */
function OrderRows({
  orders,
  currencies,
}: {
  readonly orders: readonly OrderRow[];
  readonly currencies: readonly string[];
}): React.JSX.Element {
  return (
    <div>
      {currencies.length === 1 ? (
        <p className="mp-line-currency">Amounts in {currencies[0]}.</p>
      ) : null}
      <ul className="mp-line-list" role="list">
        {orders.map((order) => (
          <CommerceLine
            key={order.order_number}
            kind="Order"
            name={order.order_number}
            facts={[
              placedDate(order.placed_at),
              `${order.item_count} ${order.item_count === 1 ? 'piece' : 'pieces'}`,
              statusLabel(order.status),
            ]}
            amount={amountCell(order.grand_total)}
            currency={order.currency}
            href={`/checkout/confirmation/${order.order_number}`}
          />
        ))}
      </ul>
    </div>
  );
}
