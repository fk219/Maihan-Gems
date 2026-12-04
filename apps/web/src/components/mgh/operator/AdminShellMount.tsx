'use client';

import dynamic from 'next/dynamic';
import type { ConsoleGrants } from './admin-nav.js';

const AdminConsoleApp = dynamic(() => import('./AdminConsoleApp'), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-[#F4F2EE]" />,
});

/**
 * The console's client mount. The server page resolves what this session's role
 * may see (`grantsFor`) and passes it down as plain data, so the client bundle
 * never imports the domain policy.
 */
export default function AdminShellMount({ grants }: { readonly grants?: ConsoleGrants }) {
  return <AdminConsoleApp grants={grants} />;
}
