import type { Metadata } from 'next';

import { ArticleSections } from '@/components/editorial/ArticleSections';
import { NextReading } from '@/components/editorial/NextReading';
import { NotPublished } from '@/components/editorial/NotPublished';
import { splitKicker } from '@/components/editorial/kicker';
import { EditorialShell } from '@/components/system/EditorialShell';
import { Prose } from '@/components/system/Prose';
import { getAllPolicyPages, getPolicyPageContent } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

interface PolicyLeafProps {
  readonly params: Promise<{ policySlug: string }>;
}

export async function generateMetadata({ params }: PolicyLeafProps): Promise<Metadata> {
  const { policySlug } = await params;
  const policy = getPolicyPageContent(policySlug);

  if (policy === null) {
    return {
      title: 'Not yet published | Maihan Gems',
      robots: { index: false, follow: true },
    };
  }

  return {
    title: `${policy.title} | Maihan Gems`,
    description: policy.lede,
    alternates: { canonical: `${SITE_URL}/policy/${policy.slug}` },
  };
}

export default async function PolicyPage({ params }: PolicyLeafProps) {
  const { policySlug } = await params;
  const policy = getPolicyPageContent(policySlug);

  if (policy === null) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Policy', href: '/policy' }, { label: 'Not yet published' }]}
        eyebrow="Maison policy"
        title="Not yet published."
        measure="narrow"
      >
        <NotPublished
          title="No policy at this address."
          parentHref="/policy"
          parentLabel="Read the policies"
        />
      </EditorialShell>
    );
  }

  const { eyebrow, detail } = splitKicker(policy.kicker);
  const others = getAllPolicyPages().filter((entry) => entry.slug !== policy.slug);

  return (
    <EditorialShell
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Policy', href: '/policy' },
        { label: policy.title },
      ]}
      eyebrow={eyebrow}
      title={policy.title}
      meta={detail === null ? undefined : <span>{detail}</span>}
      after={
        others.length === 0 ? undefined : (
          <NextReading
            id="policy-next"
            title="Other policies"
            links={others.map((entry) => ({
              label: entry.title,
              href: `/policy/${entry.slug}`,
            }))}
          />
        )
      }
    >
      <Prose lead={policy.lede}>
        <ArticleSections sections={policy.sections} />
      </Prose>
    </EditorialShell>
  );
}
