/**
 * apps/web/src/app/console-preview/vendor/page.tsx
 *
 * The vendor console's state sheet. Same chrome, same table and form recipes,
 * the partner nav and partner KPIs. No session, no database, no fetch.
 */
import type { Metadata } from 'next';
import '../../../styles/portal-premium.css';
import '../../../styles/console-v21.css';
import '../../../styles/console-v22.css';
import { ConsoleStateSheet } from '../../../components/mgh/operator/ConsoleStateSheet.js';

export const metadata: Metadata = {
  title: 'Vendor console state sheet | Maihan Gems',
  robots: { index: false, follow: false },
};

export default function VendorConsolePreviewPage(): React.JSX.Element {
  return <ConsoleStateSheet portal="vendor" />;
}
