/**
 * apps/web/src/components/mgh/operator/vendor-nav.spec.ts
 *
 * The vendor rail is one model read by the mounted portal and the static state
 * sheet. If a destination exists in one and not the other, the sheet stops
 * being evidence for the mounted console. These assertions pin the two
 * settlement destinations and the properties the rail depends on.
 */
import { describe, expect, it } from 'vitest';

import { VENDOR_NAV, VENDOR_NAV_ITEMS } from './vendor-nav.js';

describe('VENDOR_NAV', () => {
  it('exposes every destination exactly once', () => {
    const ids = VENDOR_NAV_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'overview',
      'analytics',
      'submissions',
      'inventory',
      'new',
      'orders',
      'statement',
      'settings',
    ]);
  });

  it('places orders and statement under their own settlement group', () => {
    const settlement = VENDOR_NAV.find((group) => group.head === 'Settlement');
    expect(settlement?.items.map((item) => item.label)).toEqual(['Orders', 'Statement']);
  });

  it('gives every destination a distinct visible label', () => {
    const labels = VENDOR_NAV_ITEMS.map((item) => item.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
