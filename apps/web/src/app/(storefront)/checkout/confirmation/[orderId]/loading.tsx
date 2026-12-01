import { FunnelSkeleton } from '../../../../../components/system/Skeleton.js';

/**
 * The receipt's loading frame. It renders inside the checkout group's
 * `PageShell`, so it reserves the masthead box, the lines and the totals panel
 * without opening a second page frame.
 */
export default function Loading() {
  return <FunnelSkeleton label="Reading the order ledger" count={3} stepper={false} masthead />;
}
