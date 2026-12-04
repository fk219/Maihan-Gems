'use client';

/**
 * apps/web/src/components/mgh/operator/screens/GovernanceScreen.tsx
 *
 * Data governance: the staging-conflict queue and the derived-identity review
 * queue (INV-08), in the console's existing frame.
 *
 * What this screen may not do, by design:
 *   - it never picks a side on its own; a resolution is either an explicit
 *     side or an explicit typed value, and the form starts empty;
 *   - it never promotes a derived identity to a source SKU and never fills an
 *     attribute. Approval records a review decision only;
 *   - it never presents a second decision as possible: the server refuses one,
 *     and the decided views are read-only.
 *
 * Endpoints (all gated server-side by ADR-027):
 *   GET  /api/v1/admin/conflicts?resolved=&batchId=&limit=&offset=
 *   POST /api/v1/admin/conflicts/{conflictId}/resolve
 *   GET  /api/v1/admin/derived-identities?reviewState=&limit=&offset=
 *   POST /api/v1/admin/derived-identities/{productId}/approve
 *   POST /api/v1/admin/derived-identities/{productId}/reject
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';

import { EmptyState } from '../../../system/EmptyState.js';
import { adminApi } from '../admin-api.js';
import type { ConsoleGrants } from '../admin-nav.js';
import { badgeClass, statusLabel } from '../console-labels.js';
import {
  ConsoleFact,
  ConsoleNotice,
  ConsoleSectionHead,
  ConsoleSectionSkeleton,
  ConsoleSourceLink,
} from '../console-parts.js';
import type { NoticeTone } from '../console-parts.js';

interface ConflictRow {
  readonly id: string;
  readonly import_batch_id: string;
  readonly batch_key: string | null;
  readonly entity_kind: string;
  readonly entity_ref: string;
  readonly field_name: string;
  readonly value_a: string | null;
  readonly source_url_a: string | null;
  readonly value_b: string | null;
  readonly source_url_b: string | null;
  readonly resolution: string | null;
  readonly resolved_by: string | null;
  readonly resolved_at: string | null;
  readonly created_at: string;
}

type ReviewState = 'UNREVIEWED' | 'PENDING' | 'APPROVED' | 'REJECTED';

interface DerivedRow {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly source_url: string | null;
  readonly source_sku: null;
  readonly source_sku_derived: string;
  readonly sku_evidence_status: string;
  readonly state: string;
  readonly created_at: string;
  readonly review_state: ReviewState;
  readonly review_note: string | null;
  readonly reviewed_by: string | null;
  readonly reviewed_at: string | null;
}

type Notice = { readonly tone: NoticeTone; readonly text: string } | null;
type Panel = 'conflicts' | 'identities';
type ConflictFilter = 'OPEN' | 'RESOLVED' | 'ALL';
type IdentityView = 'AWAITING' | 'APPROVED' | 'REJECTED' | 'ALL';

const DECIDABLE = new Set<ReviewState>(['UNREVIEWED', 'PENDING']);

const shortId = (value: string | null): string => (value === null ? '—' : value.slice(0, 8));

const dateOf = (value: string | null): string =>
  value === null
    ? '—'
    : new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const conflictFilterLabel: Record<ConflictFilter, string> = {
  OPEN: 'Open conflicts',
  RESOLVED: 'Resolved conflicts',
  ALL: 'All conflicts',
};

const identityViewLabel: Record<IdentityView, string> = {
  AWAITING: 'Awaiting review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  ALL: 'All derived identities',
};

export function GovernanceScreen({
  batchId,
  batchKey,
  onClearBatch,
  grants,
}: {
  readonly batchId: string | null;
  readonly batchKey: string | null;
  readonly onClearBatch: () => void;
  readonly grants: ConsoleGrants | null;
}): React.JSX.Element {
  const [panel, setPanel] = useState<Panel>('conflicts');
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  // Conflicts
  const [conflictFilter, setConflictFilter] = useState<ConflictFilter>('OPEN');
  const [conflicts, setConflicts] = useState<readonly ConflictRow[]>([]);
  const [conflictTotal, setConflictTotal] = useState(0);
  const [conflictLoading, setConflictLoading] = useState(true);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [selectedConflict, setSelectedConflict] = useState<ConflictRow | null>(null);
  const [resolution, setResolution] = useState('');
  const [conflictNote, setConflictNote] = useState('');

  // Derived identities
  const [identityView, setIdentityView] = useState<IdentityView>('AWAITING');
  const [identities, setIdentities] = useState<readonly DerivedRow[]>([]);
  const [identityTotal, setIdentityTotal] = useState(0);
  const [identitySplit, setIdentitySplit] = useState<{ unreviewed: number; pending: number } | null>(null);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [selectedIdentity, setSelectedIdentity] = useState<DerivedRow | null>(null);
  const [identityNote, setIdentityNote] = useState('');

  const canResolve = grants?.resolveConflicts ?? true;
  const canDecide = grants?.decideDerived ?? true;

  const loadConflicts = useCallback(async (): Promise<void> => {
    setConflictLoading(true);
    setConflictError(null);
    const params = new URLSearchParams({ limit: '50', offset: '0' });
    if (conflictFilter === 'OPEN') params.set('resolved', 'false');
    if (conflictFilter === 'RESOLVED') params.set('resolved', 'true');
    if (batchId !== null) params.set('batchId', batchId);

    const result = await adminApi<ConflictRow[]>(`/api/v1/admin/conflicts?${params.toString()}`);
    if (result.ok) {
      setConflicts(result.data);
      setConflictTotal(result.meta?.total ?? result.data.length);
    } else {
      setConflicts([]);
      setConflictTotal(0);
      setConflictError(result.message);
    }
    setConflictLoading(false);
  }, [conflictFilter, batchId]);

  useEffect(() => {
    void loadConflicts();
  }, [loadConflicts]);

  const loadIdentities = useCallback(async (): Promise<void> => {
    setIdentityLoading(true);
    setIdentityError(null);
    setIdentitySplit(null);
    const read = (
      state: ReviewState,
    ): Promise<{ items: readonly DerivedRow[]; total: number } | { error: string }> =>
      adminApi<DerivedRow[]>(
        `/api/v1/admin/derived-identities?limit=200&reviewState=${state}`,
      ).then((result) =>
        result.ok
          ? { items: result.data, total: result.meta?.total ?? result.data.length }
          : { error: result.message },
      );

    if (identityView === 'AWAITING') {
      const [unreviewed, pending] = await Promise.all([read('UNREVIEWED'), read('PENDING')]);
      const failure = 'error' in unreviewed ? unreviewed : 'error' in pending ? pending : null;
      if (failure !== null) {
        setIdentities([]);
        setIdentityTotal(0);
        setIdentityError(failure.error);
      } else if ('items' in unreviewed && 'items' in pending) {
        setIdentities([...unreviewed.items, ...pending.items]);
        setIdentityTotal(unreviewed.total + pending.total);
        setIdentitySplit({ unreviewed: unreviewed.total, pending: pending.total });
      }
    } else {
      const params = new URLSearchParams({ limit: '200' });
      if (identityView === 'APPROVED') params.set('reviewState', 'APPROVED');
      if (identityView === 'REJECTED') params.set('reviewState', 'REJECTED');
      const result = await adminApi<DerivedRow[]>(
        `/api/v1/admin/derived-identities?${params.toString()}`,
      );
      if (result.ok) {
        setIdentities(result.data);
        setIdentityTotal(result.meta?.total ?? result.data.length);
      } else {
        setIdentities([]);
        setIdentityTotal(0);
        setIdentityError(result.message);
      }
    }
    setIdentityLoading(false);
  }, [identityView]);

  useEffect(() => {
    if (panel === 'identities') void loadIdentities();
  }, [panel, loadIdentities]);

  const openConflict = (row: ConflictRow): void => {
    setSelectedConflict(row);
    setResolution(row.resolution ?? '');
    setConflictNote('');
    setNotice(null);
  };

  const openIdentity = (row: DerivedRow): void => {
    setSelectedIdentity(row);
    setIdentityNote('');
    setNotice(null);
  };

  const resolveSelectedConflict = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (selectedConflict === null) return;
    const chosen = resolution.trim();
    if (chosen.length === 0) {
      setNotice({ tone: 'error', text: 'Choose side A, side B, or type a resolution.' });
      return;
    }
    if (
      !window.confirm(
        `Resolve ${selectedConflict.field_name} for ${selectedConflict.entity_ref}? ` +
          'The decision is recorded once and can never be edited.',
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await adminApi<ConflictRow>(
      `/api/v1/admin/conflicts/${encodeURIComponent(selectedConflict.id)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          resolution: chosen,
          ...(conflictNote.trim().length === 0 ? {} : { note: conflictNote.trim() }),
        }),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({
      tone: 'good',
      text: `Resolution recorded for ${selectedConflict.entity_ref} · ${selectedConflict.field_name}.`,
    });
    setSelectedConflict(null);
    setResolution('');
    setConflictNote('');
    await loadConflicts();
  };

  const decideIdentity = async (decision: 'approve' | 'reject'): Promise<void> => {
    if (selectedIdentity === null) return;
    const text = identityNote.trim();
    if (decision === 'reject' && text.length === 0) {
      setNotice({ tone: 'error', text: 'A reason is required to reject a derived identity.' });
      return;
    }
    const prompt =
      decision === 'approve'
        ? `Approve ${selectedIdentity.source_sku_derived}? The decision is terminal, and the evidence stays INFERRED.`
        : `Reject ${selectedIdentity.source_sku_derived}? The rejection is terminal and never deletes the row.`;
    if (!window.confirm(prompt)) return;

    setBusy(true);
    setNotice(null);
    const result = await adminApi<DerivedRow>(
      `/api/v1/admin/derived-identities/${encodeURIComponent(selectedIdentity.id)}/${decision}`,
      {
        method: 'POST',
        body: JSON.stringify(
          decision === 'approve'
            ? text.length === 0
              ? {}
              : { note: text }
            : { reason: text },
        ),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({
      tone: 'good',
      text:
        decision === 'approve'
          ? `Approved ${selectedIdentity.source_sku_derived}. The evidence status is unchanged.`
          : `Rejected ${selectedIdentity.source_sku_derived}. The row is retained.`,
    });
    setSelectedIdentity(null);
    setIdentityNote('');
    await loadIdentities();
  };

  const batchesInView = useMemo(
    () => new Set(conflicts.map((row) => row.import_batch_id)).size,
    [conflicts],
  );

  const conflictKpis = (
    <div className="portal-grid--stats">
      <div className="portal-card portal-stat">
        <span className="portal-stat__label">{conflictFilterLabel[conflictFilter]}</span>
        <span className="portal-stat__value">{conflictTotal}</span>
        <span className="portal-stat__meta">Counted by the server for this view</span>
      </div>
      <div className="portal-card portal-stat">
        <span className="portal-stat__label">Rows loaded</span>
        <span className="portal-stat__value">{conflicts.length}</span>
        <span className="portal-stat__meta">Newest first, 50 per page</span>
      </div>
      <div className="portal-card portal-stat">
        <span className="portal-stat__label">Batches in view</span>
        <span className="portal-stat__value">{batchesInView}</span>
        <span className="portal-stat__meta">Distinct import batches in these rows</span>
      </div>
    </div>
  );

  const identityKpis =
    identityView === 'AWAITING' && identitySplit !== null ? (
      <div className="portal-grid--stats">
        <div className="portal-card portal-stat">
          <span className="portal-stat__label">Awaiting review</span>
          <span className="portal-stat__value">{identityTotal}</span>
          <span className="portal-stat__meta">Unreviewed plus pending</span>
        </div>
        <div className="portal-card portal-stat">
          <span className="portal-stat__label">Unreviewed</span>
          <span className="portal-stat__value">{identitySplit.unreviewed}</span>
          <span className="portal-stat__meta">No review has started</span>
        </div>
        <div className="portal-card portal-stat">
          <span className="portal-stat__label">Pending</span>
          <span className="portal-stat__value">{identitySplit.pending}</span>
          <span className="portal-stat__meta">Queued and awaiting a decision</span>
        </div>
      </div>
    ) : (
      <div className="portal-grid--stats">
        <div className="portal-card portal-stat">
          <span className="portal-stat__label">{identityViewLabel[identityView]}</span>
          <span className="portal-stat__value">{identityTotal}</span>
          <span className="portal-stat__meta">Counted by the server for this view</span>
        </div>
        <div className="portal-card portal-stat">
          <span className="portal-stat__label">Rows loaded</span>
          <span className="portal-stat__value">{identities.length}</span>
          <span className="portal-stat__meta">Up to 200 per view</span>
        </div>
      </div>
    );

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Governance"
        title={panel === 'conflicts' ? 'Staging conflicts' : 'Derived identities'}
        sub={
          panel === 'conflicts'
            ? 'Both sides of every migration conflict, kept verbatim until a person decides.'
            : 'The derived identities. A decision records a review; it never creates a source SKU.'
        }
      >
        <div className="portal-seg" role="group" aria-label="Governance queue">
          {(['conflicts', 'identities'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`portal-seg__item ${panel === value ? 'is-active' : ''}`}
              aria-pressed={panel === value}
              onClick={() => {
                setPanel(value);
                setSelectedConflict(null);
                setSelectedIdentity(null);
                setNotice(null);
              }}
            >
              {value === 'conflicts' ? 'Conflicts' : 'Derived identities'}
            </button>
          ))}
        </div>
      </ConsoleSectionHead>

      {notice === null ? null : <ConsoleNotice tone={notice.tone}>{notice.text}</ConsoleNotice>}

      {panel === 'conflicts' ? (
        <>
          <div className="portal-inline">
            <div className="portal-seg" role="group" aria-label="Conflict state">
              {(['OPEN', 'RESOLVED', 'ALL'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`portal-seg__item ${conflictFilter === value ? 'is-active' : ''}`}
                  aria-pressed={conflictFilter === value}
                  onClick={() => {
                    setConflictFilter(value);
                    setSelectedConflict(null);
                  }}
                >
                  {value === 'OPEN' ? 'Open' : value === 'RESOLVED' ? 'Resolved' : 'All'}
                </button>
              ))}
            </div>
            {batchId === null ? null : (
              <span className="portal-inline">
                <span className="portal-badge portal-badge--pending">
                  Batch {batchKey ?? shortId(batchId)}
                </span>
                <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={onClearBatch}>
                  Show every batch
                </button>
              </span>
            )}
          </div>

          {conflictLoading ? (
            <ConsoleSectionSkeleton label="Loading staging conflicts" />
          ) : selectedConflict !== null ? (
            <section className="portal-card portal-card--pad" aria-labelledby="conflict-detail-title">
              <div className="portal-inline" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="portal-btn portal-btn--ghost portal-btn--sm"
                  onClick={() => {
                    setSelectedConflict(null);
                    setNotice(null);
                  }}
                >
                  <ArrowLeft /> All conflicts
                </button>
                <span className={badgeClass(selectedConflict.resolution === null ? 'PENDING' : 'APPROVED')}>
                  {selectedConflict.resolution === null ? 'Open' : 'Resolved'}
                </span>
              </div>

              <div className="console-detail-head">
                <div>
                  <p className="portal-mono">{selectedConflict.entity_ref}</p>
                  <h2 className="portal-card__title" id="conflict-detail-title">
                    {selectedConflict.field_name}
                  </h2>
                  <p className="portal-card__sub">
                    {selectedConflict.entity_kind} · batch{' '}
                    {selectedConflict.batch_key ?? shortId(selectedConflict.import_batch_id)} · recorded{' '}
                    {dateOf(selectedConflict.created_at)}
                  </p>
                </div>
              </div>

              <div className="console-compare">
                <div className="console-compare__side">
                  <p className="portal-label">Side A</p>
                  <p className="console-value">{selectedConflict.value_a ?? 'No value recorded'}</p>
                  <ConsoleSourceLink href={selectedConflict.source_url_a} label="Open source A" />
                </div>
                <div className="console-compare__side">
                  <p className="portal-label">Side B</p>
                  <p className="console-value">{selectedConflict.value_b ?? 'No value recorded'}</p>
                  <ConsoleSourceLink href={selectedConflict.source_url_b} label="Open source B" />
                </div>
              </div>

              {selectedConflict.resolution === null ? (
                canResolve ? (
                  <form className="console-form" onSubmit={(event) => void resolveSelectedConflict(event)}>
                    <div className="console-form__row">
                      <button
                        type="button"
                        className="portal-btn portal-btn--ghost portal-btn--sm"
                        disabled={busy || selectedConflict.value_a === null}
                        onClick={() => setResolution(selectedConflict.value_a ?? '')}
                      >
                        Use side A
                      </button>
                      <button
                        type="button"
                        className="portal-btn portal-btn--ghost portal-btn--sm"
                        disabled={busy || selectedConflict.value_b === null}
                        onClick={() => setResolution(selectedConflict.value_b ?? '')}
                      >
                        Use side B
                      </button>
                    </div>
                    <div>
                      <label className="portal-label" htmlFor="conflict-resolution">
                        Resolution
                      </label>
                      <input
                        id="conflict-resolution"
                        className="portal-input"
                        value={resolution}
                        onChange={(event) => setResolution(event.target.value)}
                        maxLength={2000}
                        placeholder="The value the canonical record will hold"
                      />
                    </div>
                    <div>
                      <label className="portal-label" htmlFor="conflict-note">
                        Why (optional)
                      </label>
                      <input
                        id="conflict-note"
                        className="portal-input"
                        value={conflictNote}
                        onChange={(event) => setConflictNote(event.target.value)}
                        maxLength={1000}
                        placeholder="Recorded with the decision"
                      />
                    </div>
                    <p className="portal-card__sub">
                      A conflict is resolved once. The second decision is refused by the API, and the
                      audit row keeps both sides.
                    </p>
                    <div className="console-form__row">
                      <button type="submit" className="portal-btn portal-btn--gold" disabled={busy}>
                        {busy ? 'Recording…' : 'Resolve once'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <ConsoleNotice tone="info">
                    Your role can read this queue but not resolve it. Ask a migration engineer or an
                    administrator.
                  </ConsoleNotice>
                )
              ) : (
                <div className="console-facts">
                  <ConsoleFact label="Recorded resolution">
                    <p className="console-value">{selectedConflict.resolution}</p>
                  </ConsoleFact>
                  <ConsoleFact label="Decided">
                    <p>{dateOf(selectedConflict.resolved_at)}</p>
                  </ConsoleFact>
                  <ConsoleFact label="Decided by">
                    <p className="portal-mono">{shortId(selectedConflict.resolved_by)}</p>
                  </ConsoleFact>
                </div>
              )}
            </section>
          ) : conflictError !== null ? (
            <EmptyState
              title={
                conflictError.toLowerCase().includes('not permitted')
                  ? 'Not permitted for your role'
                  : 'The conflict queue could not be read'
              }
              action={
                <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void loadConflicts()}>
                  Try again
                </button>
              }
            >
              <p>{conflictError}</p>
            </EmptyState>
          ) : conflicts.length === 0 ? (
            <EmptyState
              title={conflictFilter === 'OPEN' ? 'No open conflicts' : 'No conflicts in this view'}
              action={
                conflictFilter === 'OPEN' ? (
                  <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => setConflictFilter('RESOLVED')}>
                    Show resolved
                  </button>
                ) : undefined
              }
            >
              <p>
                {conflictFilter === 'OPEN'
                  ? 'Every staged conflict in this view has a recorded resolution.'
                  : 'Run the migration staging stage to record conflicts.'}
              </p>
            </EmptyState>
          ) : (
            <>
              {conflictKpis}
              <div className="portal-card portal-table-wrap" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">
                    Staging conflicts, {conflictFilterLabel[conflictFilter].toLowerCase()}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Entity</th>
                      <th scope="col">Field</th>
                      <th scope="col">Side A</th>
                      <th scope="col">Side B</th>
                      <th scope="col">State</th>
                      <th scope="col">Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conflicts.map((row) => (
                      <tr key={row.id}>
                        <td data-sticky>
                          <span className="strong">{row.entity_ref}</span>
                          <span className="dim">{row.entity_kind}</span>
                        </td>
                        <td className="mono">{row.field_name}</td>
                        <td>
                          <span className="console-clamp">{row.value_a ?? '—'}</span>
                        </td>
                        <td>
                          <span className="console-clamp">{row.value_b ?? '—'}</span>
                        </td>
                        <td>
                          <span className={badgeClass(row.resolution === null ? 'PENDING' : 'APPROVED')}>
                            {row.resolution === null ? 'Open' : 'Resolved'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="portal-btn portal-btn--ghost portal-btn--sm"
                            aria-label={`Open conflict ${row.field_name} for ${row.entity_ref}`}
                            onClick={() => openConflict(row)}
                          >
                            {row.resolution === null ? 'Read both sides' : 'Read decision'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : identityLoading ? (
        <ConsoleSectionSkeleton label="Loading the derived identity queue" />
      ) : selectedIdentity !== null ? (
        <section className="portal-card portal-card--pad" aria-labelledby="identity-detail-title">
          <div className="portal-inline" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="portal-btn portal-btn--ghost portal-btn--sm"
              onClick={() => {
                setSelectedIdentity(null);
                setNotice(null);
              }}
            >
              <ArrowLeft /> All derived identities
            </button>
            <span className={badgeClass(selectedIdentity.review_state)}>
              {statusLabel(selectedIdentity.review_state)}
            </span>
          </div>

          <h2 className="portal-card__title" id="identity-detail-title">
            {selectedIdentity.title}
          </h2>
          <p className="portal-card__sub">
            {selectedIdentity.slug} · created {dateOf(selectedIdentity.created_at)}
          </p>

          <div className="console-facts">
            <ConsoleFact label="Derived SKU">
              <p className="portal-mono">{selectedIdentity.source_sku_derived}</p>
            </ConsoleFact>
            <ConsoleFact label="Evidence status">
              <p>
                <span className={badgeClass(selectedIdentity.sku_evidence_status)}>
                  {statusLabel(selectedIdentity.sku_evidence_status)}
                </span>{' '}
                <span className="dim">No source SKU exists for this piece.</span>
              </p>
            </ConsoleFact>
            <ConsoleFact label="Publication state">
              <p>
                <span className={badgeClass(selectedIdentity.state)}>{statusLabel(selectedIdentity.state)}</span>
              </p>
            </ConsoleFact>
            <ConsoleFact label="Source">
              <p>
                <ConsoleSourceLink href={selectedIdentity.source_url} />
              </p>
            </ConsoleFact>
            <ConsoleFact label="Review note">
              <p>{selectedIdentity.review_note ?? 'No note recorded.'}</p>
            </ConsoleFact>
            <ConsoleFact label="Decision recorded">
              <p>
                {selectedIdentity.reviewed_at === null
                  ? 'No decision yet.'
                  : `${dateOf(selectedIdentity.reviewed_at)} · ${shortId(selectedIdentity.reviewed_by)}`}
              </p>
            </ConsoleFact>
          </div>

          {DECIDABLE.has(selectedIdentity.review_state) ? (
            canDecide ? (
              <div className="console-form">
                <p className="portal-card__sub">
                  Approval records the review decision only. Every attribute stays null, the SKU
                  evidence stays INFERRED, and the product stays unpublished.
                </p>
                <div>
                  <label className="portal-label" htmlFor="identity-note">
                    Note or rejection reason
                  </label>
                  <textarea
                    id="identity-note"
                    className="portal-textarea"
                    rows={3}
                    value={identityNote}
                    onChange={(event) => setIdentityNote(event.target.value)}
                    maxLength={1000}
                    placeholder="A rejection requires a reason. An approval may carry a note."
                  />
                </div>
                <div className="console-form__row">
                  <button
                    type="button"
                    className="portal-btn portal-btn--gold"
                    disabled={busy}
                    onClick={() => void decideIdentity('approve')}
                  >
                    <Check /> {busy ? 'Recording…' : 'Approve identity'}
                  </button>
                  <button
                    type="button"
                    className="portal-btn portal-btn--danger"
                    disabled={busy}
                    onClick={() => void decideIdentity('reject')}
                  >
                    <X /> Reject identity
                  </button>
                </div>
              </div>
            ) : (
              <ConsoleNotice tone="info">
                Your role can read this queue but not decide it. The approve and reject endpoints
                require the derived-approval capability.
              </ConsoleNotice>
            )
          ) : (
            <div className="console-facts">
              <ConsoleFact label="Decision">
                <p>{statusLabel(selectedIdentity.review_state)} — recorded decisions are terminal.</p>
              </ConsoleFact>
            </div>
          )}
        </section>
      ) : identityError !== null ? (
        <EmptyState
          title={
            identityError.toLowerCase().includes('not permitted')
              ? 'Not permitted for your role'
              : 'The derived identity queue could not be read'
          }
          action={
            <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void loadIdentities()}>
              Try again
            </button>
          }
        >
          <p>{identityError}</p>
        </EmptyState>
      ) : (
        <>
          <div className="portal-inline">
            <div className="portal-seg" role="group" aria-label="Derived identity view">
              {(['AWAITING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`portal-seg__item ${identityView === value ? 'is-active' : ''}`}
                  aria-pressed={identityView === value}
                  onClick={() => setIdentityView(value)}
                >
                  {value === 'AWAITING' ? 'Awaiting' : value === 'ALL' ? 'All' : value === 'APPROVED' ? 'Approved' : 'Rejected'}
                </button>
              ))}
            </div>
          </div>

          {identities.length === 0 ? (
            <EmptyState title="No derived identities in this view">
              <p>
                A row appears here when a product carries a derived SKU and no source SKU. Run the
                derived-identity projection to populate the queue.
              </p>
            </EmptyState>
          ) : (
            <>
              {identityKpis}
              <div className="portal-card portal-table-wrap" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">
                    Derived identities, {identityViewLabel[identityView].toLowerCase()}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Piece</th>
                      <th scope="col">Derived SKU</th>
                      <th scope="col">Evidence</th>
                      <th scope="col">Review</th>
                      <th scope="col">Note</th>
                      <th scope="col">Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {identities.map((row) => (
                      <tr key={row.id}>
                        <td data-sticky>
                          <span className="strong">{row.title}</span>
                          <span className="dim">{row.slug}</span>
                        </td>
                        <td className="mono">{row.source_sku_derived}</td>
                        <td>
                          <span className={badgeClass(row.sku_evidence_status)}>
                            {statusLabel(row.sku_evidence_status)}
                          </span>
                        </td>
                        <td>
                          <span className={badgeClass(row.review_state)}>{statusLabel(row.review_state)}</span>
                        </td>
                        <td>
                          <span className="console-clamp">{row.review_note ?? '—'}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="portal-btn portal-btn--ghost portal-btn--sm"
                            aria-label={`Open derived identity ${row.source_sku_derived}`}
                            onClick={() => openIdentity(row)}
                          >
                            {DECIDABLE.has(row.review_state) ? 'Review' : 'View'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
