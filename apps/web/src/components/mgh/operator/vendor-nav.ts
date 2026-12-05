/**
 * apps/web/src/components/mgh/operator/vendor-nav.ts
 *
 * The vendor console's one navigation model, the same arrangement as
 * `admin-nav.ts`: the mounted portal and the static state sheet read this list
 * instead of each keeping a copy, so a destination cannot exist in one and be
 * missing from the other.
 *
 * There is no display gating here. Every vendor destination is available to an
 * approved vendor member, and each endpoint still gates on the membership
 * itself (ADR-026); the rail adds no permission of its own.
 */
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Package,
  PackageSearch,
  PlusCircle,
  Settings,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';

export type VendorTab =
  | 'overview'
  | 'analytics'
  | 'submissions'
  | 'inventory'
  | 'new'
  | 'orders'
  | 'statement'
  | 'settings';

export interface VendorNavItem {
  readonly id: VendorTab;
  readonly label: string;
  readonly icon: LucideIcon;
}

export interface VendorNavGroup {
  readonly head: string;
  readonly items: readonly VendorNavItem[];
}

export const VENDOR_NAV: readonly VendorNavGroup[] = [
  {
    head: 'Shop',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'analytics', label: 'Sales', icon: TrendingUp },
      { id: 'submissions', label: 'My Submissions', icon: PackageSearch },
      { id: 'inventory', label: 'Live Inventory', icon: Package },
      { id: 'new', label: 'Add Product', icon: PlusCircle },
    ],
  },
  {
    head: 'Settlement',
    items: [
      { id: 'orders', label: 'Orders', icon: ShoppingBag },
      { id: 'statement', label: 'Statement', icon: Wallet },
    ],
  },
  {
    head: 'Support',
    items: [{ id: 'settings', label: 'Settings', icon: Settings }],
  },
];

export const VENDOR_NAV_ITEMS: readonly VendorNavItem[] = VENDOR_NAV.flatMap((group) => group.items);
