/**
 * apps/web/src/app/admin/login/page.tsx
 *
 * ADR-027 — the administrative sign-in route.
 *
 * A static segment beats the `[[...adminPath]]` optional catch-all, so this
 * page renders without the console guard and therefore without a redirect
 * loop. It renders the one AuthShell every door uses; only the surface label,
 * title and copy are the console's own.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AdminLoginForm } from '../../../components/admin/AdminLoginForm.js';
import { AuthShell } from '../../../components/auth/AuthShell.js';
import { DemoLoginButton } from '../../../components/auth/DemoLoginButton.js';
import { getAdminSession } from '../../../lib/admin-session.js';
import { isDemoLoginEnabled } from '../../../lib/demo-login.js';

export const metadata: Metadata = {
  title: 'Console sign in | Maihan Gems',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage(): Promise<React.JSX.Element> {
  const session = await getAdminSession();
  if (session !== null) redirect('/admin');

  const demoEnabled = isDemoLoginEnabled();

  return (
    <AuthShell
      main
      surface="Atelier console"
      eyebrow="Administration"
      title="Atelier console"
      description="Administrative access is restricted to authorised staff. Every privileged action is recorded with its before and after state."
      demo={demoEnabled ? <DemoLoginButton surface="admin" redirectTo="/admin" /> : undefined}
      back={{ href: '/', label: '← Return to the storefront' }}
    >
      <AdminLoginForm />
    </AuthShell>
  );
}
