'use client';

/**
 * apps/web/src/components/mgh/operator/screens/MigrationScreen.tsx
 *
 * The migration console: import batches with what each one staged, accepted,
 * rejected and quarantined, and how many staging conflicts it still holds open.
 * "Governance" hands the batch to the conflict queue; this screen never edits,
 * retries or deletes a batch.
 *
 * Endpoint:
 *   GET /api/v1/admin/import-batches?limit=&offset=
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { EmptyState } from '../../../system/EmptyState.js';
import { adminApi } from '../admin-api.js';
import { badgeClass, statusLabel } from '../console-labels.js';
import {
  ConsoleNotice,
  ConsoleSectionHead,
  ConsoleSectionSkeleton,
} from '../console-parts.js';
import type { NoticeTone } from '../console-parts.js';

interface ImportBatchRow {
  readonly id: string;
  readonly batch_key: string;
  readonly source_system: string;
  readonly source_artifact: string;
  readonly source_sha256: string | null;
  readonly status: string;
  readonly started_at: string | null;
  readonly finished_at: string | null;
  readonly records_seen: number;
  readonly records_accepted: number;
  readonly records_rejected: number;
  readonly records_quarantined: number;
  readonly notes: string | null;
  readonly created_at: string;
  readonly staged_rows: number;
  readonly conflict_rows: number;
  readonly open_conflict_rows: number;
}

type Notice = { readonly tone: NoticeTone; readonly text: string } | null;

const dateOf = (value: string | null): string =>
  value === null
    ? '—'
    : new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function MigrationScreen({
  onOpenGovernance,
}: {
  readonly onOpenGovernance: (batchId: string, batchKey: string) => void;
}): React.JSX.Element {
  const [batches, setBatches] = useState<readonly ImportBatchRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    const result = await adminApi<ImportBatchRow[]>('/api/v1/admin/import-batches?limit=50&offset=0');
    if (result.ok) {
      setBatches(result.data);
      setTotal(result.meta?.total ?? result.data.length);
    } else {
      setBatches([]);
      setTotal(0);
      setError(result.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sums = useMemo(() => {
    let accepted = 0;
    let rejected = 0;
    let quarantined = 0;
    let open = 0;
    for (const batch of batches) {
      accepted += batch.records_accepted;
      rejected += batch.records_rejected;
      quarantined += batch.records_quarantined;
      open += batch.open_conflict_rows;
    }
    return { accepted, rejected, quarantined, open };
  }, [batches]);

  const readOpenConflicts = (batch: ImportBatchRow): void => {
    if (batch.open_conflict_rows === 0) {
      setNotice({
        tone: 'info',
        text: `${batch.batch_key} has no open conflict. Its resolved decisions are in Governance.`,
      });
    } else {
      setNotice(null);
    }
    onOpenGovernance(batch.id, batch.batch_key);
  };

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Migration"
        title="Import batches"
        sub="Each run of the migration pipeline, with what it staged and what it still needs a person to settle."
      />

      {notice === null ? null : <ConsoleNotice tone={notice.tone}>{notice.text}</ConsoleNotice>}

      {loading ? (
        <ConsoleSectionSkeleton label="Loading import batches" />
      ) : error !== null ? (
        <EmptyState
          title={
            error.toLowerCase().includes('not permitted')
              ? 'Not permitted for your role'
              : 'The batch list could not be read'
          }
          action={
            <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void load()}>
              Try again
            </button>
          }
        >
          <p>{error}</p>
        </EmptyState>
      ) : batches.length === 0 ? (
        <EmptyState title="No import batches yet">
          <p>
            A batch appears when the migration staging stage runs. The console never starts a
            migration run.
          </p>
        </EmptyState>
      ) : (
        <>
          <div className="portal-grid--stats">
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Batches</span>
              <span className="portal-stat__value">{total}</span>
              <span className="portal-stat__meta">Newest first, 50 per page</span>
            </div>
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Records accepted</span>
              <span className="portal-stat__value">{sums.accepted}</span>
              <span className="portal-stat__meta">On this page</span>
            </div>
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Quarantined</span>
              <span className="portal-stat__value">{sums.quarantined}</span>
              <span className="portal-stat__meta">Rejected rows: {sums.rejected} on this page</span>
            </div>
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Open conflicts</span>
              <span className="portal-stat__value">{sums.open}</span>
              <span className="portal-stat__meta">Waiting in Governance</span>
            </div>
          </div>

          <div className="portal-card portal-table-wrap" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">Import batches, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Batch</th>
                  <th scope="col">Source</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Seen</th>
                  <th scope="col" className="num">Accepted</th>
                  <th scope="col" className="num">Quarantined</th>
                  <th scope="col" className="num">Conflicts</th>
                  <th scope="col">Started</th>
                  <th scope="col">Settle</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td data-sticky>
                      <span className="strong">{batch.batch_key}</span>
                      <span className="dim">{batch.source_system} · {batch.staged_rows} staged rows</span>
                    </td>
                    <td>
                      <span className="console-clamp">{batch.source_artifact}</span>
                    </td>
                    <td>
                      <span className={badgeClass(batch.status)}>{statusLabel(batch.status)}</span>
                    </td>
                    <td className="num">{batch.records_seen}</td>
                    <td className="num">{batch.records_accepted}</td>
                    <td className="num">{batch.records_quarantined}</td>
                    <td className="num">
                      {batch.open_conflict_rows} open · {batch.conflict_rows} total
                    </td>
                    <td>{dateOf(batch.started_at ?? batch.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="portal-btn portal-btn--ghost portal-btn--sm"
                        aria-label={`Open the conflicts of batch ${batch.batch_key} in Governance`}
                        onClick={() => readOpenConflicts(batch)}
                      >
                        Open conflicts
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="portal-card__sub">
            Counts are the batch&rsquo;s own record of the run. This screen reads them and does not
            recompute, retry or delete a batch.
          </p>
        </>
      )}
    </div>
  );
}
