'use client';

/**
 * apps/web/src/components/account/AccountVerifyEmailPanel.tsx
 *
 * The landing surface for `/account/verify-email?token=…` — the shape the
 * email adapter will eventually send people to (and the 301 target of the
 * legacy `/verify-email` route).
 *
 * The token arrives as a query string, which is the only place a browser can
 * receive it from a link. It is POSTed to the API immediately on button press
 * and never stored: not in localStorage, not in a cookie, not in component
 * state after submission.
 */
import { useState } from 'react';

import { Button } from '../system/Button.js';
import { Notice } from '../system/Notice.js';
import { postAuthJson, readAuthErrorMessage } from './auth-client.js';

export interface AccountVerifyEmailPanelProps {
  /** Absent when someone opens `/account/verify-email` without a link. */
  readonly token?: string;
}

export function AccountVerifyEmailPanel({
  token,
}: AccountVerifyEmailPanelProps): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (token === undefined || token.length === 0) {
    return (
      <p className="mh-auth__hint">
        Open the verification link from your email to confirm your address. If it has expired,
        request a new one from the sign-in page.
      </p>
    );
  }

  if (verified) {
    return (
      <div className="mh-auth__form">
        <p className="mh-auth__hint">
          Your email address is verified. You can sign in now.
        </p>
        <a className="mi-btn mi-btn--secondary" href="/account/login">
          Continue to sign in
        </a>
      </div>
    );
  }

  async function confirm(): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      const result = await postAuthJson('/api/v1/auth/verify-email', { token });
      if (!result.ok) {
        setError(readAuthErrorMessage(result.body, 'This link is invalid or has expired.'));
        return;
      }
      setVerified(true);
    } catch {
      setError('The service is unreachable. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mh-auth__form">
      <Button type="button" variant="primary" onClick={() => void confirm()} disabled={busy}>
        {busy ? 'Verifying…' : 'Verify my email'}
      </Button>
      {error === null ? null : <Notice>{error}</Notice>}
    </div>
  );
}
