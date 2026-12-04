import type { Metadata } from 'next';

import { EditorialCard } from '@/components/system/EditorialCard';
import { EditorialShell } from '@/components/system/EditorialShell';
import { EmptyState } from '@/components/system/EmptyState';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getAllPolicyPages } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

const policies = getAllPolicyPages();

export const metadata: Metadata = {
  title: 'Maison policy | Maihan Gems',
  description:
    'Dispatch and returns, privacy, terms of sale, treatment disclosure and sourcing: the terms the house trades on.',
  alternates: { canonical: `${SITE_URL}/policy` },
};

export default function PolicyIndexPage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Policy' }]}
      eyebrow="Maison policy"
      title="The terms the house trades on."
      description="Dispatch and returns, privacy, terms of sale, treatment disclosure and sourcing."
      meta={
        policies.length === 0 ? undefined : (
          <span>
            <strong>{policies.length}</strong> {policies.length === 1 ? 'policy' : 'policies'} on file
          </span>
        )
      }
      measure="wide"
    >
      <section aria-labelledby="policy-index">
        <SectionHeader
          id="policy-index"
          title="Every policy on file"
          line="Each page is the policy as it stands, not a summary of it."
        />

        {policies.length === 0 ? (
          <EmptyState title="Not yet published.">
            No policy has been published yet. Nothing was written to fill the gap.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {policies.map((policy) => (
              <li key={policy.slug}>
                <EditorialCard
                  href={`/policy/${policy.slug}`}
                  kind="Policy"
                  name={policy.title}
                  excerpt={policy.lede}
                  action="Read the policy"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </EditorialShell>
  );
}
