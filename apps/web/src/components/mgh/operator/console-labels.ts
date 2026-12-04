/**
 * apps/web/src/components/mgh/operator/console-labels.ts
 *
 * The console's status vocabulary. One map from a raw enum member to a human
 * label and one map to a chip tone, shared by every screen so a status never
 * renders as a bare database value and never relies on colour alone.
 *
 * Values the admin surfaces can return today: catalogue/order states already
 * used by the console, CMS workflow states, certificate and extraction states,
 * derived-identity review states, anomaly severities and import-batch states.
 */
export const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  PAID: 'Paid',
  IN_FULFILLMENT: 'In fulfilment',
  FULFILLED: 'Fulfilled',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
  ACTIVE: 'Active',
  DRAFT: 'Draft',
  SOLD: 'Sold',
  RESERVED: 'Reserved',
  ARCHIVED: 'Archived',
  PUBLISHED: 'Published',
  IN_REVIEW: 'In review',
  SUBMITTED: 'Submitted',
  HOLD: 'On hold',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  UNREVIEWED: 'Unreviewed',
  PENDING: 'Pending',
  NEW: 'New',
  CONTACTED: 'Contacted',
  CONVERTED: 'Converted',
  LOST: 'Lost',
  VERIFIED: 'Verified',
  UNVERIFIED: 'Unverified',
  EXTRACTED: 'Extracted',
  CROSS_CHECKED: 'Cross-checked',
  FLAGGED: 'Flagged',
  INFERRED: 'Inferred',
  COMPLETED: 'Completed',
  RUNNING: 'Running',
  FAILED: 'Failed',
  ERROR: 'Error',
  WARN: 'Warning',
  INFO: 'Info',
};

const ACTIVE = new Set([
  'ACTIVE', 'PAID', 'APPROVED', 'CONVERTED', 'DELIVERED', 'FULFILLED',
  'PUBLISHED', 'VERIFIED', 'COMPLETED',
]);

const PENDING = new Set([
  'SUBMITTED', 'RESERVED', 'PENDING_PAYMENT', 'NEW', 'QUOTE', 'IN_FULFILLMENT',
  'HOLD', 'IN_REVIEW', 'PENDING', 'UNREVIEWED', 'RUNNING', 'EXTRACTED',
  'UNVERIFIED',
]);

const NEUTRAL = new Set(['SOLD', 'CONTACTED', 'REFUNDED', 'ARCHIVED']);

const NEGATIVE = new Set(['REJECTED', 'CANCELLED', 'LOST', 'FAILED', 'FLAGGED', 'ERROR']);

export const statusLabel = (status: string): string =>
  STATUS_LABELS[status] ?? status.replaceAll('_', ' ').toLowerCase();

export const badgeClass = (status: string): string => {
  if (ACTIVE.has(status)) return 'portal-badge portal-badge--active';
  if (PENDING.has(status)) return 'portal-badge portal-badge--pending';
  if (NEUTRAL.has(status)) return 'portal-badge portal-badge--sold';
  if (NEGATIVE.has(status)) return 'portal-badge portal-badge--rejected';
  return 'portal-badge portal-badge--draft';
};

/** Confidence bands from packages/domain/src/certificate/confidence-policy. */
export const bandClass = (band: string): string => {
  if (band === 'HIGH') return 'portal-badge portal-badge--active';
  if (band === 'MEDIUM' || band === 'LOW') return 'portal-badge portal-badge--pending';
  return 'portal-badge portal-badge--rejected';
};

export const percent = (value: number | null): string =>
  value === null ? '—' : `${Math.round(value * 100)}%`;
