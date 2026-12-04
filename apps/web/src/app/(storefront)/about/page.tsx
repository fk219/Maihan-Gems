import type { Metadata } from 'next';
import Link from 'next/link';

import { ArticleSections } from '@/components/editorial/ArticleSections';
import { NotPublished } from '@/components/editorial/NotPublished';
import { EditorialCard } from '@/components/system/EditorialCard';
import { EditorialShell } from '@/components/system/EditorialShell';
import { Prose } from '@/components/system/Prose';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getAboutPageContent } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

const content = getAboutPageContent();

type AboutPage = NonNullable<ReturnType<typeof getAboutPageContent>>;

const isAboutPage = (page: ReturnType<typeof getAboutPageContent>): page is AboutPage =>
  page !== null && page !== undefined;

export const metadata: Metadata = {
  title: `${content === null || content === undefined ? 'About the house' : content.title} | Maihan Gems`,
  description:
    content === null || content === undefined
      ? 'The house, its evidence standard and its Geneva atelier.'
      : content.lede,
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
  if (content === null || content === undefined) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'About' }]}
        eyebrow="The house"
        title="About the house"
        measure="narrow"
      >
        <NotPublished title="No house page at this address." parentHref="/" parentLabel="Return to the home page" />
      </EditorialShell>
    );
  }

  const siblings = [getAboutPageContent('provenance'), getAboutPageContent('atelier')].filter(
    (page): page is AboutPage => isAboutPage(page) && page.slug !== content.slug,
  );

  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'About' }]}
      eyebrow="The house"
      title={content.title}
      description={content.lede}
      meta={<span>{content.kicker}</span>}
      after={
        siblings.length === 0 ? undefined : (
          <>
            <SectionHeader
              id="about-more"
              title="More on the house"
              line="Where the stones come from, and where the settings are made."
            />
            <ul className="mp-grid" role="list">
              {siblings.map((page) => (
                <li key={page.slug}>
                  <EditorialCard
                    href={`/about/${page.slug}`}
                    kind="The house"
                    name={page.title}
                    excerpt={page.lede}
                    action="Read the page"
                  />
                </li>
              ))}
            </ul>
          </>
        )
      }
    >
      <Prose>
        <ArticleSections sections={content.sections} />
      </Prose>

      <p className="mp-note">
        The house publishes the record behind a stone, not a story about it. To ask a question
        instead, <Link href="/contact">write to the house</Link>.
      </p>
    </EditorialShell>
  );
}
