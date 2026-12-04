/**
 * apps/web/src/lib/admin-nav-grants.spec.ts
 *
 * The console rail's contract. Two things are asserted:
 *
 *   1. the four new destinations exist, are grouped, and declare the same
 *      (module, action) pair their endpoint gates on;
 *   2. the server-side grant function admits them for exactly the roles the
 *      doc 23 §3 scope table names, and no others.
 *
 * The second half is the gating test: the console is display-filtered by
 * `grantsFor(role)`, so a wrong grant would either hide a destination a role
 * can use or show one its API refuses.
 */
import { describe, expect, it } from 'vitest';

import {
  ADMIN_NAV,
  ADMIN_NAV_ITEMS,
  filterAdminNav,
  type AdminTab,
} from '../components/mgh/operator/admin-nav.js';
import { grantsFor } from './admin-nav-grants.js';

const NEW_TABS: readonly AdminTab[] = ['governance', 'migration', 'content', 'certificate-review'];

const item = (id: AdminTab) => {
  const found = ADMIN_NAV_ITEMS.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`missing nav item ${id}`);
  return found;
};

describe('admin navigation', () => {
  it('keeps every destination id unique and labelled', () => {
    const ids = ADMIN_NAV_ITEMS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of ADMIN_NAV_ITEMS) {
      expect(entry.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('adds the four governance destinations', () => {
    for (const id of NEW_TABS) {
      expect(ADMIN_NAV_ITEMS.some((entry) => entry.id === id)).toBe(true);
    }
    expect(item('governance').label).toBe('Governance');
    expect(item('migration').label).toBe('Migration');
    expect(item('content').label).toBe('Pages');
    expect(item('certificate-review').label).toBe('Certificate review');
  });

  it('groups them under Content, Data and Trust', () => {
    const groupOf = (id: AdminTab) =>
      ADMIN_NAV.find((group) => group.items.some((entry) => entry.id === id))?.head;
    expect(groupOf('content')).toBe('Content');
    expect(groupOf('governance')).toBe('Data');
    expect(groupOf('migration')).toBe('Data');
    expect(groupOf('certificate-review')).toBe('Trust');
  });

  it('declares the capability each endpoint gates on', () => {
    expect(item('governance').requires).toEqual([
      { module: 'conflicts', action: 'list' },
      { module: 'derived_approvals', action: 'list' },
    ]);
    expect(item('migration').requires).toEqual([{ module: 'import_batches', action: 'list' }]);
    expect(item('content').requires).toEqual([{ module: 'content', action: 'list' }]);
    expect(item('certificate-review').requires).toEqual([{ module: 'certificates', action: 'list' }]);
  });

  it('leaves the pre-existing destinations ungated', () => {
    for (const id of ['overview', 'inventory', 'orders', 'settings'] as const) {
      expect(item(id).requires).toBeUndefined();
    }
  });

  it('filters denied destinations and drops a group left empty', () => {
    const visible = filterAdminNav(ADMIN_NAV, ['overview', 'governance', 'migration']);
    expect(visible.map((group) => group.head)).toEqual(['Shop', 'Data']);
    expect(visible[0]?.items.map((entry) => entry.id)).toEqual(['overview']);
    expect(visible[1]?.items.map((entry) => entry.id)).toEqual(['governance', 'migration']);
  });

  it('shows every destination when there is no role information', () => {
    expect(filterAdminNav(ADMIN_NAV, null)).toEqual(ADMIN_NAV);
  });
});

describe('grantsFor', () => {
  it('admits every new destination to ADMIN_SUPER', () => {
    const grants = grantsFor('ADMIN_SUPER');
    for (const id of NEW_TABS) expect(grants.tabs).toContain(id);
    expect(grants.resolveConflicts).toBe(true);
    expect(grants.decideDerived).toBe(true);
    expect(grants.writeContent).toBe(true);
    expect(grants.approveContent).toBe(true);
    expect(grants.publishContent).toBe(true);
    expect(grants.decideCertificates).toBe(true);
    expect(grants.resolveAnomalies).toBe(true);
  });

  it('admits governance and migration to MIGRATION_ENGINEER only', () => {
    const grants = grantsFor('MIGRATION_ENGINEER');
    expect(grants.tabs).toContain('governance');
    expect(grants.tabs).toContain('migration');
    expect(grants.tabs).not.toContain('content');
    expect(grants.tabs).not.toContain('certificate-review');
    expect(grants.resolveConflicts).toBe(true);
    expect(grants.decideDerived).toBe(true);
    expect(grants.writeContent).toBe(false);
    expect(grants.decideCertificates).toBe(false);
  });

  it('admits certificate review to TRUST_REVIEWER only', () => {
    const grants = grantsFor('TRUST_REVIEWER');
    expect(grants.tabs).toContain('certificate-review');
    expect(grants.tabs).not.toContain('governance');
    expect(grants.tabs).not.toContain('migration');
    expect(grants.decideCertificates).toBe(true);
    expect(grants.resolveAnomalies).toBe(true);
    expect(grants.resolveConflicts).toBe(false);
  });

  it('separates content editing from content approval', () => {
    const editor = grantsFor('CONTENT_EDITOR');
    expect(editor.tabs).toContain('content');
    expect(editor.writeContent).toBe(true);
    expect(editor.approveContent).toBe(false);
    expect(editor.publishContent).toBe(false);

    const publisher = grantsFor('CONTENT_PUBLISHER');
    expect(publisher.tabs).toContain('content');
    expect(publisher.writeContent).toBe(true);
    expect(publisher.approveContent).toBe(true);
    expect(publisher.publishContent).toBe(true);
  });

  it('admits none of the four to READ_ONLY_ANALYST', () => {
    const grants = grantsFor('READ_ONLY_ANALYST');
    for (const id of NEW_TABS) expect(grants.tabs).not.toContain(id);
    expect(grants.resolveConflicts).toBe(false);
    expect(grants.decideDerived).toBe(false);
    expect(grants.writeContent).toBe(false);
    expect(grants.decideCertificates).toBe(false);
    expect(grants.resolveAnomalies).toBe(false);
  });

  it('keeps the pre-existing destinations for every role', () => {
    for (const role of ['READ_ONLY_ANALYST', 'CONTENT_EDITOR', 'TRUST_REVIEWER'] as const) {
      expect(grantsFor(role).tabs).toContain('overview');
      expect(grantsFor(role).tabs).toContain('settings');
    }
  });
});
