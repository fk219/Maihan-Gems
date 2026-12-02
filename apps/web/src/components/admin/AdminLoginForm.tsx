'use client';

/**
 * apps/web/src/components/admin/AdminLoginForm.tsx
 *
 * ADR-027 — the sign-in surface.
 *
 * Accessibility: labelled inputs, an announced error region, a disabled submit
 * while the request is in flight, and no password value retained after submit.
 * Presentation is the shared design-system form inside the one AuthShell, so
 * the admin and vendor doors keep one visual system.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '../system/Button.js';
import { Input } from '../system/Input.js';
import { Label } from '../system/Label.js';
import { Notice } from '../system/Notice.js';

export function AdminLoginForm(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'same-origin',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(body?.error?.message ?? 'Sign-in failed.');
        return;
      }
      const body = (await response.json()) as {
        data?: { user?: { role?: string | null } };
        user?: { role?: string | null };
      };
      // The success envelope wraps payloads in `data`; accept either shape so a
      // transport change cannot silently break sign-in again.
      const role = body?.data?.user?.role ?? body?.user?.role ?? null;
      if (role === null || role === undefined) {
        setError('This account has no administrative role.');
        return;
      }
      window.location.assign('/admin');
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
        <Label htmlFor="admin-login-email">Email</Label>
        <Input
          id="admin-login-email"
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="mh-auth__field">
        <Label htmlFor="admin-login-password">Password</Label>
        <Input
          id="admin-login-password"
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
