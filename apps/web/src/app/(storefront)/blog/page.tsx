import type { Metadata } from 'next';

import { formatPublishedDate } from '@/components/editorial/format';
import { EditorialCard } from '@/components/system/EditorialCard';
import { EditorialShell } from '@/components/system/EditorialShell';
import { EmptyState } from '@/components/system/EmptyState';
import { SectionHeader } from '@/components/system/SectionHeader';
import { getAllBlogPosts } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

const posts = getAllBlogPosts();

export const metadata: Metadata = {
  title: 'The Maihan Journal | Maihan Gems',
  description: 'Field notes, lapidary notes and laboratory notes from the house.',
  alternates: { canonical: `${SITE_URL}/blog` },
};

export default function BlogIndexPage() {
  return (
    <EditorialShell
      crumbs={[{ label: 'Home', href: '/' }, { label: 'The Journal' }]}
      eyebrow="The Journal"
      title="The Maihan Journal."
      description="Field notes from the mine gate, notes from the lapidary bench, and notes from the laboratory."
      meta={
        posts.length === 0 ? undefined : (
          <span>
            <strong>{posts.length}</strong> {posts.length === 1 ? 'piece' : 'pieces'} on file
          </span>
        )
      }
      measure="wide"
    >
      <section aria-labelledby="journal-index">
        <SectionHeader
          id="journal-index"
          title="Every piece on file"
          line="In the order they were published."
        />

        {posts.length === 0 ? (
          <EmptyState title="Not yet published.">
            No journal piece has been published yet. Nothing was written to fill the gap.
          </EmptyState>
        ) : (
          <ul className="mp-grid" role="list">
            {posts.map((post) => (
              <li key={post.slug}>
                <EditorialCard
                  href={`/blog/${post.slug}`}
                  kind={post.category}
                  name={post.title}
                  excerpt={post.lede}
                  meta={formatPublishedDate(post.publishedAt)}
                  action="Read the piece"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </EditorialShell>
  );
}
