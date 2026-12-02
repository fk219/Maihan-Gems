/**
 * apps/web/src/app/vendor/login/page.tsx
 *
 * D1 — the vendor sign-in surface.
 *
 * A static segment sits beside the portal pages, so this page renders without
 * the portal guard and therefore without a redirect loop. It renders the same
 * AuthShell as the admin door, so the two consoles feel like one system.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthShell } from '../../../components/auth/AuthShell.js';
import { DemoLoginButton } from '../../../components/auth/DemoLoginButton.js';
import { VendorLoginForm } from '../../../components/vendor/VendorLoginForm.js';
import { isDemoLoginEnabled } from '../../../lib/demo-login.js';
import { getVendorSession } from '../../../lib/vendor-session.js';

export const metadata: Metadata = {
  title: 'Vendor sign in — Maihan Gems',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

export default async function VendorLoginPage(): Promise<React.JSX.Element> {
  const session = await getVendorSession();
  if (session !== null) redirect('/vendor');

  const demoEnabled = isDemoLoginEnabled();

  return (
    <AuthShell
      main
      surface="Vendor portal"
      eyebrow="Partners"
      title="The vendor portal"
      description="Stock, orders and statements for the vendors who supply the atelier. Use the account the platform linked to your vendor; the vendor must be approved before those surfaces open."
      demo={demoEnabled ? <DemoLoginButton surface="vendor" redirectTo="/vendor" /> : undefined}
      back={{ href: '/', label: '← Return to the storefront' }}
    >
      <VendorLoginForm />
    </AuthShell>
  );
}
