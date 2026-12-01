/**
 * apps/web/src/components/catalog/ListSkeleton.tsx
 *
 * v17: this used to reserve the develop-era listing frame — a 24 px plate, a
 * 10:14 card and a facet bar — which stopped matching the page the moment the
 * canonical card landed. It now delegates to the shared page frame, so a
 * loading state can never drift from the card and the shell it resolves into.
 *
 * Kept as a named export because existing route files and specs import it.
 */
import { PageSkeleton } from '../system/Skeleton.js';

export function ListSkeleton({ cards = 6 }: { cards?: number }) {
  return <PageSkeleton count={cards} />;
}
