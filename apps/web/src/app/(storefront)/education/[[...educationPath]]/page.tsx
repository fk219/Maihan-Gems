import type { Metadata } from 'next';

import { ArticleSections } from '@/components/editorial/ArticleSections';
import { NextReading } from '@/components/editorial/NextReading';
import { NotPublished } from '@/components/editorial/NotPublished';
import { formatPublishedDate } from '@/components/editorial/format';
import { EditorialCard } from '@/components/system/EditorialCard';
import { EditorialShell } from '@/components/system/EditorialShell';
import { EmptyState } from '@/components/system/EmptyState';
import { Prose } from '@/components/system/Prose';
import { SectionHeader } from '@/components/system/SectionHeader';
import {
  getEducationArticleByPath,
  getEducationHubData,
} from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

interface EducationProps {
  readonly params: Promise<{ educationPath?: string[] }>;
}

export async function generateMetadata({ params }: EducationProps): Promise<Metadata> {
  const { educationPath } = await params;
  const article = getEducationArticleByPath(educationPath);

  if (article !== null) {
    return {
      title: `${article.title} | Maihan Gems`,
      description: article.lede,
      alternates: { canonical: `${SITE_URL}/education/${article.slugKey}` },
    };
  }

  if (educationPath !== undefined && educationPath.length > 0) {
    return {
      title: 'Not yet published | Maihan Gems',
      robots: { index: false, follow: true },
    };
  }

  return {
    title: 'The reading room | Maihan Gems',
    description: 'Notes from the gemmology bench on colour, disclosure and matched pairs.',
    alternates: { canonical: `${SITE_URL}/education` },
  };
}

export default async function EducationPage({ params }: EducationProps) {
  const { educationPath } = await params;
  const article = getEducationArticleByPath(educationPath);

  if (educationPath !== undefined && educationPath.length > 0 && article === null) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Reading room', href: '/education' }, { label: 'Not yet published' }]}
        eyebrow="Reading room"
        title="Not yet published."
        measure="narrow"
      >
        <NotPublished
          title="No note at this address."
          parentHref="/education"
          parentLabel="Open the reading room"
        />
      </EditorialShell>
    );
  }

  if (article !== null) {
    const others = getEducationHubData().filter((entry) => entry.slugKey !== article.slugKey);

    return (
      <EditorialShell
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Reading room', href: '/education' },
          { label: article.category },
        ]}
        eyebrow={article.category}
        title={article.title}
        meta={
          <>
            <span>Updated {formatPublishedDate(article.updatedAt)}</span>
            <span>{article.readingMinutes} min read</span>
          </>
        }
        after={
          others.length === 0 ? undefined : (
            <NextReading
              id="reading-next"
              title="More in the reading room"
              links={others.map((entry) => ({
                label: entry.title,
                href: `/education/${entry.slugKey}`,
                meta: `${entry.readingMinutes} min read`,
              }))}
            />
          )
        }
      >
        <Prose lead={article.lede}>
          <ArticleSections sections={article.sections} />
        </Prose>
      </EditorialShell>
    );
  }

  const notes = getEducationHubData();

  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Reading room' }]}
      eyebrow="Reading room"
      title="How these stones are read."
      description="Notes from the gemmology bench on colour, disclosure and matched pairs."
      measure="wide"
    >
      <section aria-labelledby="reading-index">
        <SectionHeader
          id="reading-index"
          title="Every note on file"
          line="Filed under the bench that wrote it."
        />

        {notes.length === 0 ? (
          <EmptyState title="Not yet published.">
            No note has been published in the reading room yet. Nothing was written to fill the gap.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {notes.map((note) => (
              <li key={note.slugKey}>
                <EditorialCard
                  href={`/education/${note.slugKey}`}
                  kind={note.category}
                  name={note.title}
                  excerpt={note.lede}
                  meta={`${note.readingMinutes} min read`}
                  action="Read the note"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </EditorialShell>
  );
}
