import { OrderSkeleton } from '../../../components/system/Skeleton.js';

/**
 * The cart's loading frame: the same plate, masthead box, row trays and summary
 * panel the resolved page paints, so the island's content lands on the box that
 * was already reserved.
 */
export default function Loading() {
  return <OrderSkeleton label="Opening your tray" count={2} />;
}
