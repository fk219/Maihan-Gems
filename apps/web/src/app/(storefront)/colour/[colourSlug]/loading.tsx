/**
 * Route-level loading state (v16): the shared page skeleton — the same shell,
 * masthead box and card grid the resolved route paints. One aria-busy
 * announcement, no spinners, bones owned by Skullet.
 */
import { PageSkeleton } from '../../../../components/system/Skeleton.js';

export default function Loading() {
  return <PageSkeleton />;
}
