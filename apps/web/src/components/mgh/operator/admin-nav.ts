/**
 * apps/web/src/components/mgh/operator/admin-nav.ts
 *
 * The admin console's one navigation model. It lives outside the console
 * component so the mounted console, the static state sheet and the tests read
 * the same list, and so the module list a destination needs is stated once.
 *
 * `requires` is an any-of list of (module, action) pairs from doc 23 §3. The
 * decision itself is made on the server by `lib/admin-nav-grants.ts`, which
 * calls the domain's `hasCapability`; the client only receives the resulting
 * tab ids and booleans. Nothing here grants access: every endpoint still gates
 * on its own.
 *
 * This module is safe for the client bundle: the `@maihan/domain` import is
 * type-only, because the domain barrel pulls `node:crypto` at runtime.
 */
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BadgeCheck,
  BadgePercent,
  Building2,
  ClipboardCheck,
  FileStack,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Mail,
  PackageSearch,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import type { AdminAction, AdminModule } from '@maihan/domain';

export type AdminTab =
  | 'overview'
  | 'inventory'
  | 'orders'
  | 'submissions'
  | 'vendors'
  | 'discounts'
  | 'certificates'
  | 'leads'
  | 'governance'
  | 'migration'
  | 'content'
  | 'certificate-review'
  | 'audit'
  | 'settings'
  | 'help';

export interface AdminCapability {
  readonly module: AdminModule;
  readonly action: AdminAction;
}

export interface AdminNavItem {
  readonly id: AdminTab;
  readonly label: string;
  readonly icon: LucideIcon;
  /** Any one of these admits the destination. Omitted means always present. */
  readonly requires?: readonly AdminCapability[];
}

export interface AdminNavGroup {
  readonly head: string;
  readonly items: readonly AdminNavItem[];
}

/**
 * What the server is willing to admit for this actor. The tab list is display
 * filtering only; each screen still handles a 403 from its own endpoint.
 */
export interface ConsoleGrants {
  readonly tabs: readonly AdminTab[];
  readonly resolveConflicts: boolean;
  readonly decideDerived: boolean;
  readonly writeContent: boolean;
  readonly approveContent: boolean;
  readonly publishContent: boolean;
  readonly decideCertificates: boolean;
  readonly resolveAnomalies: boolean;
}

export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    head: 'Shop',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'inventory', label: 'Inventory', icon: PackageSearch },
      { id: 'orders', label: 'Orders', icon: ShoppingCart },
      { id: 'submissions', label: 'Submissions', icon: ClipboardCheck },
      { id: 'vendors', label: 'Vendors', icon: Building2 },
      { id: 'discounts', label: 'Discounts', icon: BadgePercent },
      { id: 'certificates', label: 'Certificates', icon: ShieldCheck },
      { id: 'leads', label: 'Leads', icon: Mail },
    ],
  },
  {
    head: 'Content',
    items: [
      {
        id: 'content',
        label: 'Pages',
        icon: FileText,
        requires: [{ module: 'content', action: 'list' }],
      },
    ],
  },
  {
    head: 'Data',
    items: [
      {
        id: 'governance',
        label: 'Governance',
        icon: Scale,
        requires: [
          { module: 'conflicts', action: 'list' },
          { module: 'derived_approvals', action: 'list' },
        ],
      },
      {
        id: 'migration',
        label: 'Migration',
        icon: FileStack,
        requires: [{ module: 'import_batches', action: 'list' }],
      },
    ],
  },
  {
    head: 'Trust',
    items: [
      {
        id: 'certificate-review',
        label: 'Certificate review',
        icon: BadgeCheck,
        requires: [{ module: 'certificates', action: 'list' }],
      },
    ],
  },
  {
    head: 'Support',
    items: [
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'help', label: 'Help', icon: HelpCircle },
      { id: 'audit', label: 'Audit log', icon: Activity },
    ],
  },
];

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = ADMIN_NAV.flatMap((group) => group.items);

/**
 * Drop the destinations this actor cannot use and any group left empty.
 *
 * `allowed === null` means the caller has no role information (the console's
 * own fallback); it shows every destination and lets each endpoint refuse. A
 * denied destination that is still reachable by URL renders an honest
 * not-permitted state rather than a blank screen.
 */
export function filterAdminNav(
  groups: readonly AdminNavGroup[],
  allowed: readonly AdminTab[] | null,
): readonly AdminNavGroup[] {
  if (allowed === null) return groups;
  return groups
    .map((group) => ({
      head: group.head,
      items: group.items.filter((item) => allowed.includes(item.id)),
    }))
    .filter((group) => group.items.length > 0);
}
