'use client';

/**
 * apps/web/src/components/account/AccountLoginForm.tsx
 *
 * Customer sign-in, plus the always-200 password-reset request.
 *
 * Behaviour that matters:
 *   - The password is cleared on every outcome, including failure.
 *   - The server's own message is shown; the form never guesses why it failed.
 *   - An account with no administrative role lands on `/account`; an
 *     administrative actor lands on `/admin`. The role is read from the
 *     response, and a null role is a normal customer, not an error.
 *   - The reset request shares the email field and shows the same
 *     non-enumerating answer whether or not the address exists.
 *
 * Presentation is the shared design-system form inside the one AuthShell.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '../system/Button.js';
import { Input } from '../system/Input.js';
import { Label } from '../system/Label.js';
import { Notice } from '../system/Notice.js';
import { postAuthJson, readAuthErrorMessage } from './auth-client.js';

interface LoginBody {
  user?: { role?: string | null };
}

export function AccountLoginForm(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await postAuthJson('/api/v1/auth/login', { email, password });
      if (!result.ok) {
        setError(readAuthErrorMessage(result.body, 'Sign-in failed. Try again.'));
        return;
      }
      const role = (result.body as LoginBody | null)?.user?.role ?? null;
      window.location.assign(role === null ? '/account' : '/admin');
    } catch {
      setError('The service is unreachable. Try again.');
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  async function requestReset(): Promise<void> {
    setResetError(null);
    setResetNotice(null);
    if (email.trim().length === 0) {
      setResetError('Enter your email address above first.');
      return;
    }
    setResetBusy(true);
    try {
      const result = await postAuthJson('/api/v1/auth/request-password-reset', { email });
      if (!result.ok) {
        setResetError(readAuthErrorMessage(result.body, 'The request could not be sent.'));
        return;
      }
      // Same wording for every address: this screen must not enumerate.
      setResetNotice(
        'If an account exists for that address, a reset link has been issued. It expires in one hour.',
      );
    } catch {
      setResetError('The service is unreachable. Try again.');
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mh-auth__form">
      <div className="mh-auth__field">
        <Label htmlFor="account-login-email">Email</Label>
        <Input
          id="account-login-email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="mh-auth__field">
        <Label htmlFor="account-login-password">Password</Label>
        <Input
          id="account-login-password"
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

      <details className="mh-auth__details">
        <summary>Forgot your password?</summary>
        <p className="mh-auth__hint">We will use the email address above.</p>
        <Button type="button" variant="secondary" onClick={requestReset} disabled={resetBusy}>
          {resetBusy ? 'Requesting…' : 'Email me a reset link'}
        </Button>
        {resetNotice === null ? null : <Notice tone="positive">{resetNotice}</Notice>}
        {resetError === null ? null : <Notice>{resetError}</Notice>}
      </details>
    </form>
  );
}
