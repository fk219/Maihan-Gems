'use client';

/**
 * apps/web/src/components/vendor/VendorLoginForm.tsx
 *
 * D1 — vendor sign-in reuses the ONE session endpoint (ADR-027). After the
 * cookie is set, the form asks `/api/v1/vendor/me` whether the account is an
 * approved vendor member. Signing in successfully is not the same as being a
 * vendor, so the redirect only happens after the membership check passes.
 *
 * Accessibility: labelled inputs, an announced error region, a disabled submit
 * while in flight, and the password is cleared after every attempt.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '../system/Button.js';
import { Input } from '../system/Input.js';
import { Label } from '../system/Label.js';
import { Notice } from '../system/Notice.js';

interface VendorError {
  code?: string;
  message?: string;
}

export function VendorLoginForm(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const login = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'same-origin',
      });
      if (!login.ok) {
        const body = (await login.json().catch(() => null)) as { error?: VendorError } | null;
        setError(body?.error?.message ?? 'Sign-in failed.');
        return;
      }

      // The cookie now exists. Membership and vendor state are a separate
      // decision, made by the API gate, not by the login response.
      const check = await fetch('/api/v1/vendor/me', {
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      });
      if (!check.ok) {
        const body = (await check.json().catch(() => null)) as { error?: VendorError } | null;
        const code = body?.error?.code;
        if (code === 'VENDOR_MEMBERSHIP_REQUIRED') {
          setError('This account is not linked to a vendor. Ask the platform to add you.');
        } else if (code === 'VENDOR_NOT_APPROVED') {
          setError(
            body?.error?.message ??
              'This vendor is not approved yet. Listing stock requires approval.',
          );
        } else {
          setError(body?.error?.message ?? 'The vendor portal refused this account.');
        }
        return;
      }

      window.location.assign('/vendor');
    } catch {
      setError('The service is unreachable. Try again.');
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  return (
    <form onSubmit={onSubmit} className="mh-auth__form">
      <div className="mh-auth__field">
        <Label htmlFor="vendor-login-email">Email</Label>
        <Input
          id="vendor-login-email"
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="mh-auth__field">
        <Label htmlFor="vendor-login-password">Password</Label>
        <Input
          id="vendor-login-password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error === null ? null : <Notice>{error}</Notice>}

      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
