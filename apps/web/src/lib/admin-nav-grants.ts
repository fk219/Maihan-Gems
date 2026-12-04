/**
 * apps/web/src/lib/admin-nav-grants.ts
 *
 * The one place the admin console asks the domain policy what the signed-in
 * actor may see and do. It runs on the server (the admin page is a server
 * component), so the client bundle never imports the domain barrel, which
 * pulls `node:crypto` for password and session helpers.
 *
 * This is presentation data only. `authorizeAdminRequest` remains the gate on
 * every endpoint (ADR-027): a stale or forged grant list cannot widen access,
 * it can only show a control that the API then refuses.
 */
import { hasCapability, type AdminAction, type AdminModule, type AdminRole } from '@maihan/domain';

import {
  ADMIN_NAV_ITEMS,
  type AdminTab,
  type ConsoleGrants,
} from '../components/mgh/operator/admin-nav.js';

function can(role: AdminRole, module: AdminModule, action: AdminAction): boolean {
  return hasCapability(role, module, action);
}

export function grantsFor(role: AdminRole): ConsoleGrants {
  const tabs: AdminTab[] = ADMIN_NAV_ITEMS.filter(
    (item) => item.requires === undefined || item.requires.some((need) => can(role, need.module, need.action)),
  ).map((item) => item.id);

  return {
    tabs,
    resolveConflicts: can(role, 'conflicts', 'resolve'),
    decideDerived: can(role, 'derived_approvals', 'approve'),
    writeContent: can(role, 'content', 'write'),
    approveContent: can(role, 'content', 'approve'),
    publishContent: can(role, 'content', 'publish'),
    decideCertificates: can(role, 'certificates', 'approve'),
    resolveAnomalies: can(role, 'anomalies', 'resolve'),
  };
}
