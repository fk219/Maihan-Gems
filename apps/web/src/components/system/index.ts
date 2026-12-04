/**
 * apps/web/src/components/system/index.ts
 *
 * The public surface of the design-system primitives (ADR-030). Import from
 * here, never from the individual files, so the set can grow without touching
 * call sites.
 */
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button.js';
export { Input, type InputProps } from './Input.js';
export { Label, type LabelProps } from './Label.js';
export { Card, type CardProps } from './Card.js';
export { Chip, type ChipProps, type ChipTone } from './Chip.js';
export { Kpi, type KpiProps } from './Kpi.js';
export { Toaster, notify, notifySuccess, notifyError } from './Toaster.js';
export { Notice, type NoticeProps, type NoticeTone } from './Notice.js';

/* The storefront page theme (v16). See styles/maihan-pages.css. */
export { PageShell, type PageShellProps } from './PageShell.js';
export {
  PageMasthead,
  PageCrumbs,
  type PageMastheadProps,
  type Crumb,
} from './PageMasthead.js';
export { SectionHeader, type SectionHeaderProps } from './SectionHeader.js';
export {
  EditorialShell,
  type EditorialMeasure,
  type EditorialShellProps,
} from './EditorialShell.js';
export { Prose, type ProseProps } from './Prose.js';
export { EditorialCard, type EditorialCardProps } from './EditorialCard.js';
export {
  RecordCard,
  type RecordCardProps,
  type RecordImage,
  type RecordKind,
} from './RecordCard.js';
export { RecordHero, type RecordHeroProps, type RecordFact } from './RecordHero.js';
export { EmptyState, type EmptyStateProps } from './EmptyState.js';
export { ErrorState, type ErrorStateProps } from './ErrorState.js';
export {
  CardSkeleton,
  CardSkeletonGrid,
  FunnelSkeleton,
  OrderSkeleton,
  PageSkeleton,
  SummarySkeleton,
  type CardSkeletonGridProps,
} from './Skeleton.js';
export { OrderLineBone, OrderRowsPending } from './OrderBones.js';
