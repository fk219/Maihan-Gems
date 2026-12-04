/**
 * apps/web/src/components/editorial/links.ts
 *
 * The one place that turns a content record's slug into its address. The about
 * index is stored under the slug `index`, but its address is `/about`; a
 * sibling link must not invent `/about/index`.
 *
 * Server-compatible.
 */

/** The address of a house page. */
export function aboutHref(slug: string): string {
  return slug === 'index' ? '/about' : `/about/${slug}`;
}
