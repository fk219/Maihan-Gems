import type { Metadata } from 'next';

import { ArticleSections } from '@/components/editorial/ArticleSections';
import { NextReading } from '@/components/editorial/NextReading';
import { NotPublished } from '@/components/editorial/NotPublished';
import { splitKicker } from '@/components/editorial/kicker';
import { aboutHref } from '@/components/editorial/links';
import { EditorialShell } from '@/components/system/EditorialShell';
import { Prose } from '@/components/system/Prose';
import { getAboutPageContent } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

interface AboutLeafProps {
  readonly params: Promise<{ aboutSlug: string }>;
}

type AboutPage = NonNullable<ReturnType<typeof getAboutPageContent>>;

const isAboutPage = (page: ReturnType<typeof getAboutPageContent>): page is AboutPage =>
  page !== null && page !== undefined;

export async function generateMetadata({ params }: AboutLeafProps): Promise<Metadata> {
  const { aboutSlug } = await params;
  const page = getAboutPageContent(aboutSlug);

  if (page === null || page === undefined) {
    return {
      title: 'Not yet published | Maihan Gems',
      robots: { index: false, follow: true },
    };
  }

  return {
    title: `${page.title} | Maihan Gems`,
    description: page.lede,
    alternates: { canonical: `${SITE_URL}/about/${page.slug}` },
  };
}

export default async function AboutLeafPage({ params }: AboutLeafProps) {
  const { aboutSlug } = await params;
  const page = getAboutPageContent(aboutSlug);

  if (page === null || page === undefined) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }, { label: 'Not yet published' }]}
        eyebrow="The house"
        title="Not yet published."
        measure="narrow"
      >
        <NotPublished
          title="No house page at this address."
          parentHref="/about"
          parentLabel="Read about the house"
        />
      </EditorialShell>
    );
  }

  const { eyebrow, detail } = splitKicker(page.kicker);
  const siblings = [
    getAboutPageContent(),
    getAboutPageContent('provenance'),
    getAboutPageContent('atelier'),
  ].filter((sibling): sibling is AboutPage => isAboutPage(sibling) && sibling.slug !== page.slug);

  return (
    <EditorialShell
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'About', href: '/about' },
        { label: page.title },
      ]}
      eyebrow={eyebrow}
      title={page.title}
      meta={detail === null ? undefined : <span>{detail}</span>}
      after={
        siblings.length === 0 ? undefined : (
          <NextReading
            id="about-next"
            title="More on the house"
            links={siblings.map((sibling) => ({
              label: sibling.title,
              href: aboutHref(sibling.slug),
            }))}
          />
        )
      }
    >
      <Prose lead={page.lede}>
        <ArticleSections sections={page.sections} />
      </Prose>
    </EditorialShell>
  );
}
