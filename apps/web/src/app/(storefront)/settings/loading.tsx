/**
 * Route-level loading state: the shared page frame — the same shell, the same
 * masthead box and the same 4:5 card grid the resolved page paints, so the
 * content swaps without moving.
 */
import { PageSkeleton } from '../../../components/system/Skeleton.js';

export default function Loading() {
  return <PageSkeleton />;
}
