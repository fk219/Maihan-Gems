'use client';

/**
 * apps/web/src/components/editorial/UnsubscribePanel.tsx
 *
 * One email field and one button, then one calm confirmation. The endpoint and
 * the payload are the ones the route already used
 * (`POST /api/fresh/leads/unsubscribe`, `{ email }`).
 *
 * The confirmation says what changed and what did not. It does not promise a
 * re-subscribe form: the footer renders no newsletter form, so the page points
 * at the one real way back to the house instead.
 */
import { useState } from 'react';

import { Button } from '@/components/system/Button';
import { Input } from '@/components/system/Input';
import { Label } from '@/components/system/Label';
import { Notice } from '@/components/system/Notice';

type State = 'idle' | 'busy' | 'done' | 'error';

export function UnsubscribePanel(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>('idle');
  const [message, setMessage] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setState('busy');
    setMessage('');

    try {
      const response = await fetch('/api/fresh/leads/unsubscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setMessage(body.error ?? 'The request could not be processed. Please try again.');
        setState('error');
        return;
      }

      setState('done');
    } catch {
      setMessage('The house could not be reached just now. Please try again.');
      setState('error');
    }
  };

  if (state === 'done') {
    return (
      <div className="mp-form-result">
        <Notice tone="positive">
          <b>That address is unsubscribed.</b>
        </Notice>
        <p className="mp-note">
          It will not receive the Maihan Journal again. Order and service email is unaffected.
        </p>
      </div>
    );
  }

  return (
    <form className="mp-form" onSubmit={submit}>
      {state === 'error' ? <Notice>{message}</Notice> : null}

      <div className="mp-form__row">
        <Label htmlFor="unsubscribe-email">Email address</Label>
        <Input
          id="unsubscribe-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <p className="mp-note">
        This removes the address from the Journal list only. Order confirmations and service email
        continue.
      </p>

      <Button type="submit" variant="secondary" disabled={state === 'busy'}>
        {state === 'busy' ? 'Working…' : 'Unsubscribe'}
      </Button>
    </form>
  );
}
