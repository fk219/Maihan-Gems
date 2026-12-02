'use client';

/**
 * apps/web/src/components/account/AccountRegisterForm.tsx
 *
 * Customer registration.
 *
 * The server is the authority on the password policy; this form only makes the
 * rule visible before submission (12 characters, not a common password) and
 * checks that the confirmation matches. Nothing is validated twice in a way
 * that could disagree: the browser never decides whether a password is
 * acceptable, it only relays the server's answer.
 *
 * Success is shown in place rather than redirecting, because the next step
 * depends on the environment: with no email provider wired, a development
 * build receives `devVerificationToken` and offers a one-click verify; a
 * production build tells the customer the link has been issued and that they
 * may sign in meanwhile.
 *
 * Presentation is the shared design-system form inside the one AuthShell.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '../system/Button.js';
import { Input } from '../system/Input.js';
import { Label } from '../system/Label.js';
import { Notice } from '../system/Notice.js';
import { postAuthJson, readAuthErrorMessage } from './auth-client.js';

interface RegisterBody {
  user?: { email?: string };
  devVerificationToken?: string;
}

interface Registered {
  readonly email: string;
  readonly devToken: string | null;
}

export function AccountRegisterForm(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState<Registered | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await postAuthJson('/api/v1/auth/register', {
        email,
        displayName,
        password,
      });
      if (!result.ok) {
        setError(readAuthErrorMessage(result.body, 'Registration failed. Try again.'));
        return;
      }
      const body = (result.body ?? {}) as RegisterBody;
      setRegistered({
        email: body.user?.email ?? email,
        devToken: body.devVerificationToken ?? null,
      });
    } catch {
      setError('The service is unreachable. Try again.');
    } finally {
      setBusy(false);
      // The password never stays in component state after a submit attempt.
      setPassword('');
      setConfirmation('');
    }
  }

  async function verifyNow(token: string): Promise<void> {
    setVerifyError(null);
    setVerifyBusy(true);
    try {
      const result = await postAuthJson('/api/v1/auth/verify-email', { token });
      if (!result.ok) {
        setVerifyError(readAuthErrorMessage(result.body, 'Verification failed.'));
        return;
      }
      window.location.assign('/account/login?verified=1');
    } catch {
      setVerifyError('The service is unreachable. Try again.');
    } finally {
      setVerifyBusy(false);
    }
  }

  if (registered !== null) {
    const devToken = registered.devToken;
    return (
      <div className="mh-auth__form">
        <p className="mh-auth__hint">
          Your account is created for <strong>{registered.email}</strong>.
        </p>
        <p className="mh-auth__hint">
          A verification link has been issued for that address. You can sign in now; the
          address is marked verified when the link is opened.
        </p>
        {devToken === null ? null : (
          <div className="mh-auth__devbox">
            <p className="mh-auth__hint">
              Email delivery is not connected in this environment, so the development token is
              returned here instead of being sent.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void verifyNow(devToken)}
              disabled={verifyBusy}
            >
              {verifyBusy ? 'Verifying…' : 'Verify this email now'}
            </Button>
            {verifyError === null ? null : <Notice>{verifyError}</Notice>}
          </div>
        )}
        <a className="mi-btn mi-btn--secondary" href="/account/login">
          Continue to sign in
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mh-auth__form">
      <div className="mh-auth__field">
        <Label htmlFor="account-register-name">Full name</Label>
        <Input
          id="account-register-name"
          type="text"
          name="displayName"
          autoComplete="name"
          required
          maxLength={120}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </div>
      <div className="mh-auth__field">
        <Label htmlFor="account-register-email">Email</Label>
        <Input
          id="account-register-email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="mh-auth__field">
        <Label htmlFor="account-register-password">Password</Label>
        <Input
          id="account-register-password"
          type="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={200}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby="account-register-password-rule"
        />
      </div>
      <p className="mh-auth__hint" id="account-register-password-rule">
        At least 12 characters. The most commonly used passwords are rejected.
      </p>
      <div className="mh-auth__field">
        <Label htmlFor="account-register-confirmation">Confirm password</Label>
        <Input
          id="account-register-confirmation"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={200}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </div>

      {error === null ? null : <Notice>{error}</Notice>}

      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
