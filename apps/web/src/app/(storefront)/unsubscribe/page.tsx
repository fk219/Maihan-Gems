import type { Metadata } from 'next';

import { UnsubscribePanel } from '@/components/editorial/UnsubscribePanel';
import { EditorialShell } from '@/components/system/EditorialShell';
import { SITE_URL } from '@/lib/mgh/site-url';

export const metadata: Metadata = {
  title: 'Unsubscribe | Maihan Gems',
  description: 'Remove an address from the Maihan Journal mailing list.',
  alternates: { canonical: `${SITE_URL}/unsubscribe` },
  robots: { index: false, follow: false },
};

export default function UnsubscribePage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Unsubscribe' }]}
      eyebrow="The Journal"
      title="Unsubscribe."
      description="This removes one address from the Maihan Journal list. Order and service email continue."
      measure="narrow"
    >
      <div className="mp-panel mp-panel--form">
        <UnsubscribePanel />
      </div>
    </EditorialShell>
  );
}
