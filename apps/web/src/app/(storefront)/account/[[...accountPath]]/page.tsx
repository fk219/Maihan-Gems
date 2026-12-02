/**
 * apps/web/src/app/(storefront)/account/[[...accountPath]]/page.tsx
 *
 * `/account/**` — the client atelier.
 *
 * The island is the one that talks to `/api/fresh/auth/**`, implemented as
 * thin adapters over main's ADR-027 session and `packages/db` customer
 * repositories — one identity model, one `maihan_session` cookie and one
 * `customers` row, not a second auth stack.
 *
 * A static segment outranks this optional catch-all, so `/account/login` and
 * `/account/register` keep rendering the dedicated sign-in pages. This page
 * handles the mounted app for every other `/account...` path (the app derives
 * its section from the trailing segments) and renders the shared PageShell and
 * PageMasthead from inside the island, because the greeting and the panels
 * depend on the session it reads.
 *
 * Presentation only: the session endpoint, the guard's behaviour, the
 * redirects and the noindex rule are unchanged.
 */
import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { CustomerAccountApp } from '@/components/mgh/account/CustomerAccountApp';
import { resolveSiteOrigin } from '../../../../lib/site-origin.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const base = resolveSiteOrigin(await headers());
  return {
    title: 'Your Account | Maihan Gems',
    robots: { index: false, follow: false },
    ...(base === null ? {} : { alternates: { canonical: `${base}/account` } }),
  };
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ accountPath?: string[] }>;
}) {
  const { accountPath } = await params;
  return <CustomerAccountApp subPath={accountPath ?? []} />;
}
