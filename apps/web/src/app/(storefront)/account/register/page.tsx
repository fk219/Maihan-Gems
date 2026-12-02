/**
 * apps/web/src/app/(storefront)/account/register/page.tsx
 *
 * `/account/register` — customer self-registration.
 *
 * Same static-segment-beside-catch-all rule as `/account/login`. No data
 * access, no cookie read: the one AuthShell around a client form.
 */
import type { Metadata } from 'next';
import Link from 'next/link';

import { AccountRegisterForm } from '../../../../components/account/AccountRegisterForm.js';
import { AuthShell } from '../../../../components/auth/AuthShell.js';

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a Maihan Gems account.',
  robots: { index: false, follow: false },
};

export default function AccountRegisterPage(): React.JSX.Element {
  return (
    <AuthShell
      surface="Client access"
      eyebrow="Client access"
      title="Create your account"
      description="An account keeps your enquiries, orders and saved stones in one place."
      footer={
        <span>
          Already have an account?{' '}
          <Link href="/account/login">Sign in</Link>
        </span>
      }
    >
      <AccountRegisterForm />
    </AuthShell>
  );
}
