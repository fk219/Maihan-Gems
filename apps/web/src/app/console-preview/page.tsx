/**
 * apps/web/src/app/console-preview/page.tsx
 *
 * The admin console's state sheet: the shared chrome, KPI row, ledger table
 * and form recipe with sample values. No session, no database, no fetch. It
 * exists so the console's landing state can be measured and screenshotted on
 * a build with `DATABASE_URL` unset, where `/admin/**` redirects to the door.
 *
 * Design surface only. The mounted console remains AdminConsoleApp.
 */
import type { Metadata } from 'next';
import '../../styles/portal-premium.css';
import '../../styles/console-v21.css';
import '../../styles/console-v22.css';
import { ConsoleStateSheet } from '../../components/mgh/operator/ConsoleStateSheet.js';

export const metadata: Metadata = {
  title: 'Admin console state sheet | Maihan Gems',
  robots: { index: false, follow: false },
};

export default function ConsolePreviewPage(): React.JSX.Element {
  return <ConsoleStateSheet portal="admin" />;
}
