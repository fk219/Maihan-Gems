'use client';

/**
 * apps/web/src/components/editorial/ContactForm.tsx
 *
 * The one contact form: the shared Label / Input / Button primitives and the
 * shared Notice for both outcomes, on the same `/api/fresh/leads` endpoint the
 * route already used (`source: 'viewing_request'`). No field is pre-filled
 * with a specimen reference, a date or a person: an empty field is the honest
 * default and a value in the note is one the visitor typed.
 *
 * `?salon=` and `?sku=` still arrive from a record page. The salon is matched
 * against the three the house lists; anything else is ignored rather than
 * echoed back.
 */
import { useState } from 'react';

import { Button } from '@/components/system/Button';
import { Input } from '@/components/system/Input';
import { Label } from '@/components/system/Label';
import { Notice } from '@/components/system/Notice';

const SALONS = ['Geneva', 'New York', 'London'] as const;

function matchSalon(value: string | undefined): (typeof SALONS)[number] {
  if (value === undefined) return 'Geneva';
  const found = SALONS.find((salon) => salon.toLowerCase() === value.trim().toLowerCase());
  return found ?? 'Geneva';
}

export interface ContactFormProps {
  readonly initialSalon?: string;
  readonly initialSku?: string;
}

export function ContactForm({ initialSalon, initialSku }: ContactFormProps): React.JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [salon, setSalon] = useState(() => matchSalon(initialSalon));
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2 || !email.includes('@')) {
      setError('Enter your name and an email address the house can reply to.');
      return;
    }

    setBusy(true);
    const lines = [
      `Salon: ${salon}`,
      date.trim().length > 0 ? `Preferred date: ${date.trim()}` : null,
      initialSku === undefined || initialSku.trim().length === 0 ? null : `Piece: ${initialSku.trim()}`,
      note.trim().length > 0 ? `Notes: ${note.trim()}` : null,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    try {
      const response = await fetch('/api/fresh/leads', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          source: 'viewing_request',
          note: lines,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Request failed');
      }

      setSent(true);
    } catch {
      setError('The house could not be reached just now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="mp-form-result">
        <Notice tone="positive">
          <b>Request received.</b>
        </Notice>
        <p className="mp-note">
          The request names the {salon} salon
          {date.trim().length > 0 ? ` for ${date.trim()}` : ''}. A reply comes by email, and no
          appointment is held until the house confirms it.
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setSent(false);
            setNote('');
          }}
        >
          Send another request
        </Button>
      </div>
    );
  }

  return (
    <form className="mp-form" onSubmit={onSubmit}>
      {error === null ? null : <Notice>{error}</Notice>}

      <div className="mp-form__row">
        <Label htmlFor="contact-name">Name</Label>
        <Input
          id="contact-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="mp-form__row">
        <Label htmlFor="contact-email">Email</Label>
        <Input
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div className="mp-form__row">
        <Label htmlFor="contact-salon">Salon</Label>
        <select
          id="contact-salon"
          name="salon"
          className="mi-field"
          value={salon}
          onChange={(event) => setSalon(matchSalon(event.target.value))}
        >
          {SALONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="mp-form__row">
        <Label htmlFor="contact-date">Preferred date (optional)</Label>
        <Input
          id="contact-date"
          name="date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>

      <div className="mp-form__row">
        <Label htmlFor="contact-note">Message (optional)</Label>
        <textarea
          id="contact-note"
          name="note"
          className="mi-field mp-field-area"
          rows={4}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Sending…' : 'Request a viewing'}
      </Button>

      <p className="mp-note">
        The house replies by email. Nothing is reserved until that reply confirms a time.
      </p>
    </form>
  );
}
