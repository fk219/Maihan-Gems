import type { Metadata } from 'next';

import { formatPublishedDate } from '@/components/editorial/format';
import { NextReading } from '@/components/editorial/NextReading';
import { NotPublished } from '@/components/editorial/NotPublished';
import { EditorialShell } from '@/components/system/EditorialShell';
import { Prose } from '@/components/system/Prose';
import { getAllBlogPosts, getBlogPostBySlug } from '@/lib/mgh/storefront-data';
import { SITE_URL } from '@/lib/mgh/site-url';

interface BlogLeafProps {
  readonly params: Promise<{ postSlug: string }>;
}

export async function generateMetadata({ params }: BlogLeafProps): Promise<Metadata> {
  const { postSlug } = await params;
  const post = getBlogPostBySlug(postSlug);

  if (post === null) {
    return {
      title: 'Not yet published | Maihan Gems',
      robots: { index: false, follow: true },
    };
  }

  return {
    title: `${post.title} | Maihan Gems`,
    description: post.lede,
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
  };
}

export default async function BlogPostPage({ params }: BlogLeafProps) {
  const { postSlug } = await params;
  const post = getBlogPostBySlug(postSlug);

  if (post === null) {
    return (
      <EditorialShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'The Journal', href: '/blog' }, { label: 'Not yet published' }]}
        eyebrow="The Journal"
        title="Not yet published."
        measure="narrow"
      >
        <NotPublished
          title="No journal piece at this address."
          parentHref="/blog"
          parentLabel="Read the Journal"
        />
      </EditorialShell>
    );
  }

  const others = getAllBlogPosts().filter((entry) => entry.slug !== post.slug);

  return (
    <EditorialShell
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'The Journal', href: '/blog' },
        { label: post.title },
      ]}
      eyebrow={post.category}
      title={post.title}
      meta={
        <>
          <span>{formatPublishedDate(post.publishedAt)}</span>
          <span>{post.author}</span>
          <span>{post.authorRole}</span>
        </>
      }
      after={
        others.length === 0 ? undefined : (
          <NextReading
            id="journal-next"
            title="More from the Journal"
            links={others.map((entry) => ({
              label: entry.title,
              href: `/blog/${entry.slug}`,
              meta: formatPublishedDate(entry.publishedAt),
            }))}
          />
        )
      }
    >
      <Prose lead={post.lede}>
        {post.body.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </Prose>
    </EditorialShell>
  );
}
