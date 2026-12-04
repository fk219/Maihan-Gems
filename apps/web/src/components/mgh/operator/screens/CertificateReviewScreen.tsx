'use client';

/**
 * apps/web/src/components/mgh/operator/screens/CertificateReviewScreen.tsx
 *
 * The certificate review queue and one document's dossier: per-field
 * confidence, the anomaly record, anomaly resolution, and the whole-document
 * decision.
 *
 * The screen never decides what is verifiable. It shows the domain's own
 * `verifiable` flag, states that a refusal comes from the domain, and renders
 * the API's message verbatim when the threshold or an open ERROR anomaly blocks
 * an approval.
 *
 * Endpoints:
 *   GET  /api/v1/admin/certificates?limit=&offset=
 *   GET  /api/v1/admin/certificates/{certificateId}
 *   POST /api/v1/admin/certificates/{certificateId}/decide
 *   POST /api/v1/admin/certificates/anomalies/{anomalyId}/resolve
 */
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

import { EmptyState } from '../../../system/EmptyState.js';
import { adminApi } from '../admin-api.js';
import type { ConsoleGrants } from '../admin-nav.js';
import { badgeClass, bandClass, percent, statusLabel } from '../console-labels.js';
import {
  ConsoleFact,
  ConsoleNotice,
  ConsoleSectionHead,
  ConsoleSectionSkeleton,
  ConsoleSourceLink,
} from '../console-parts.js';
import type { NoticeTone } from '../console-parts.js';

interface PendingCertificate {
  readonly id: string;
  readonly kind: string;
  readonly gemstone_id: string | null;
  readonly configuration_id: string | null;
  readonly product_id: string | null;
  readonly subject_ref: string | null;
  readonly lab_name: string | null;
  readonly certificate_number: string | null;
  readonly issue_date: string | null;
  readonly report_type: string | null;
  readonly verification_status: string;
  readonly confidence_overall: number | null;
  readonly source_url: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly field_count: number;
  readonly min_confidence: number | null;
  readonly open_error_anomalies: number;
  readonly open_warn_anomalies: number;
}

interface ReviewedField {
  readonly fieldName: string;
  readonly rawText: string | null;
  readonly normalizedValue: string | null;
  readonly numericValue: number | null;
  readonly confidence: number;
  readonly band: string;
  readonly publiclyDisplayable: boolean;
  readonly verificationStatus: string;
  readonly evidenceStatus: string;
  readonly isMaterial: boolean;
}

interface CertificateAnomaly {
  readonly id: string;
  readonly anomaly_type: string;
  readonly severity: 'INFO' | 'WARN' | 'ERROR';
  readonly detail: unknown;
  readonly created_at: string;
  readonly resolved_at: string | null;
  readonly resolved_by: string | null;
  readonly resolution: string | null;
  readonly is_open: boolean;
}

interface CertificateDetail {
  readonly certificate: PendingCertificate;
  readonly fields: readonly ReviewedField[];
  readonly anomalies: readonly CertificateAnomaly[];
  readonly openErrorAnomalies: number;
  readonly openWarnAnomalies: number;
  readonly latestReview: {
    readonly reviewer_id: string;
    readonly decision: string;
    readonly notes: string | null;
    readonly created_at: string;
  } | null;
  readonly verifiable: boolean;
}

type Notice = { readonly tone: NoticeTone; readonly text: string } | null;

const dateOf = (value: string | null): string =>
  value === null
    ? '—'
    : new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const describeDetail = (detail: unknown): string => {
  if (detail === null || detail === undefined) return 'No detail recorded';
  if (typeof detail === 'string') return detail;
  try {
    return JSON.stringify(detail);
  } catch {
    return 'Unreadable detail';
  }
};

const fieldValue = (field: ReviewedField): string => {
  if (field.normalizedValue !== null && field.normalizedValue.length > 0) return field.normalizedValue;
  if (field.numericValue !== null) return String(field.numericValue);
  if (field.rawText !== null && field.rawText.length > 0) return field.rawText;
  return 'No value extracted';
};

export function CertificateReviewScreen({
  grants,
}: {
  readonly grants: ConsoleGrants | null;
}): React.JSX.Element {
  const [queue, setQueue] = useState<readonly PendingCertificate[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  const [detail, setDetail] = useState<CertificateDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [anomalyDrafts, setAnomalyDrafts] = useState<Record<string, { resolution: string; note: string }>>({});

  const canDecide = grants?.decideCertificates ?? true;
  const canResolve = grants?.resolveAnomalies ?? true;

  const loadQueue = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    const result = await adminApi<PendingCertificate[]>('/api/v1/admin/certificates?limit=50&offset=0');
    if (result.ok) {
      setQueue(result.data);
      setTotal(result.meta?.total ?? result.data.length);
    } else {
      setQueue([]);
      setTotal(0);
      setError(result.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const openCertificate = async (certificateId: string): Promise<void> => {
    setDetailLoading(true);
    setNotice(null);
    const result = await adminApi<CertificateDetail>(
      `/api/v1/admin/certificates/${encodeURIComponent(certificateId)}`,
    );
    setDetailLoading(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setDetail(result.data);
    setReviewNote('');
    setAnomalyDrafts({});
  };

  const refreshDetail = async (certificateId: string): Promise<void> => {
    const result = await adminApi<CertificateDetail>(
      `/api/v1/admin/certificates/${encodeURIComponent(certificateId)}`,
    );
    if (result.ok) setDetail(result.data);
  };

  const decide = async (decision: 'APPROVE' | 'REJECT'): Promise<void> => {
    if (detail === null) return;
    const text = reviewNote.trim();
    if (decision === 'REJECT' && text.length === 0) {
      setNotice({ tone: 'error', text: 'A reason is required to reject a certificate.' });
      return;
    }
    const label = detail.certificate.certificate_number ?? detail.certificate.subject_ref ?? 'this document';
    if (
      !window.confirm(
        decision === 'APPROVE'
          ? `Verify ${label}? Verification is a whole-document decision and cannot be repeated.`
          : `Reject ${label}? The rejection is recorded permanently.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await adminApi<unknown>(
      `/api/v1/admin/certificates/${encodeURIComponent(detail.certificate.id)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, ...(text.length === 0 ? {} : { note: text }) }),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({
      tone: 'good',
      text: decision === 'APPROVE' ? `${label} verified.` : `${label} rejected.`,
    });
    setDetail(null);
    await loadQueue();
  };

  const resolveAnomaly = async (anomaly: CertificateAnomaly): Promise<void> => {
    if (detail === null) return;
    const draft = anomalyDrafts[anomaly.id] ?? { resolution: '', note: '' };
    const resolution = draft.resolution.trim();
    if (resolution.length === 0) {
      setNotice({ tone: 'error', text: 'A resolution is required to close an anomaly.' });
      return;
    }
    if (!window.confirm(`Resolve the ${anomaly.severity} anomaly "${anomaly.anomaly_type}"? A resolution is recorded once.`)) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await adminApi<unknown>(
      `/api/v1/admin/certificates/anomalies/${encodeURIComponent(anomaly.id)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          resolution,
          ...(draft.note.trim().length === 0 ? {} : { note: draft.note.trim() }),
        }),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({ tone: 'good', text: `Anomaly "${anomaly.anomaly_type}" resolved.` });
    setAnomalyDrafts((current) => {
      const next = { ...current };
      delete next[anomaly.id];
      return next;
    });
    await refreshDetail(detail.certificate.id);
  };

  const belowThreshold = queue.filter(
    (row) => row.min_confidence === null || row.min_confidence < 0.9,
  ).length;
  const withError = queue.filter((row) => row.open_error_anomalies > 0).length;

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Trust"
        title="Certificate review"
        sub="Documents awaiting a human decision, ordered by open anomalies and then by the least confident field."
      />

      {notice === null ? null : <ConsoleNotice tone={notice.tone}>{notice.text}</ConsoleNotice>}

      {detail !== null ? (
        <section className="portal-card portal-card--pad" aria-labelledby="certificate-detail-title">
          <div className="portal-inline" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="portal-btn portal-btn--ghost portal-btn--sm"
              onClick={() => {
                setDetail(null);
                setNotice(null);
              }}
            >
              <ArrowLeft /> Back to the queue
            </button>
            <span className={badgeClass(detail.certificate.verification_status)}>
              {statusLabel(detail.certificate.verification_status)}
            </span>
          </div>

          <h2 className="portal-card__title" id="certificate-detail-title">
            {detail.certificate.lab_name ?? 'Unnamed laboratory'} ·{' '}
            {detail.certificate.certificate_number ?? 'No number'}
          </h2>
          <p className="portal-card__sub">
            {detail.certificate.subject_ref ?? 'No subject reference'} ·{' '}
            {detail.certificate.field_count} extracted fields · lowest {percent(detail.certificate.min_confidence)}
          </p>

          <div className="console-facts">
            <ConsoleFact label="Report type">
              <p>{detail.certificate.report_type ?? '—'}</p>
            </ConsoleFact>
            <ConsoleFact label="Issued">
              <p>{detail.certificate.issue_date ?? '—'}</p>
            </ConsoleFact>
            <ConsoleFact label="Overall confidence">
              <p>{percent(detail.certificate.confidence_overall)}</p>
            </ConsoleFact>
            <ConsoleFact label="Source">
              <p>
                <ConsoleSourceLink href={detail.certificate.source_url} />
              </p>
            </ConsoleFact>
            <ConsoleFact label="Domain assessment">
              <p>
                {detail.verifiable
                  ? 'Verification is available under the domain rules.'
                  : 'Verification is blocked: a material field or an open ERROR anomaly must be settled first.'}
              </p>
            </ConsoleFact>
            <ConsoleFact label="Open anomalies">
              <p>
                {detail.openErrorAnomalies} error · {detail.openWarnAnomalies} warning
              </p>
            </ConsoleFact>
          </div>

          <h3 className="console-subhead">Extracted fields</h3>
          <div className="portal-card portal-table-wrap" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">Per-field confidence for this certificate</caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Field</th>
                  <th scope="col">Value</th>
                  <th scope="col">Confidence</th>
                  <th scope="col">Band</th>
                  <th scope="col">Material</th>
                  <th scope="col">Display</th>
                </tr>
              </thead>
              <tbody>
                {detail.fields.map((field) => (
                  <tr key={field.fieldName}>
                    <td data-sticky className="mono">{field.fieldName}</td>
                    <td>
                      <span className="console-clamp">{fieldValue(field)}</span>
                    </td>
                    <td className="num">{percent(field.confidence)}</td>
                    <td>
                      <span className={bandClass(field.band)}>{field.band}</span>
                    </td>
                    <td>{field.isMaterial ? 'Yes' : 'No'}</td>
                    <td>{field.publiclyDisplayable ? 'Public' : 'Withheld'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {detail.fields.length === 0 ? (
              <EmptyState title="No fields were extracted">
                <p>An extraction run has not recorded a field for this document.</p>
              </EmptyState>
            ) : null}
          </div>

          <h3 className="console-subhead">Anomalies</h3>
          {detail.anomalies.length === 0 ? (
            <EmptyState title="No anomalies recorded">
              <p>The extraction cross-checks found nothing to resolve.</p>
            </EmptyState>
          ) : (
            <ul className="console-anomalies">
              {detail.anomalies.map((anomaly) => {
                const draft = anomalyDrafts[anomaly.id] ?? { resolution: '', note: '' };
                return (
                  <li key={anomaly.id} className="console-anomalies__item">
                    <div className="console-anomalies__head">
                      <span className={badgeClass(anomaly.severity)}>{statusLabel(anomaly.severity)}</span>
                      <span className="strong">{anomaly.anomaly_type}</span>
                      <span className="dim">recorded {dateOf(anomaly.created_at)}</span>
                    </div>
                    <p className="console-value console-clamp">{describeDetail(anomaly.detail)}</p>
                    {anomaly.is_open ? (
                      canResolve ? (
                        <div className="console-form">
                          <div className="console-form__grid">
                            <div>
                              <label className="portal-label" htmlFor={`anomaly-resolution-${anomaly.id}`}>
                                Resolution
                              </label>
                              <input
                                id={`anomaly-resolution-${anomaly.id}`}
                                className="portal-input"
                                value={draft.resolution}
                                onChange={(event) =>
                                  setAnomalyDrafts((current) => ({
                                    ...current,
                                    [anomaly.id]: { ...draft, resolution: event.target.value },
                                  }))
                                }
                                maxLength={200}
                                placeholder="What was checked, and what the record now holds"
                              />
                            </div>
                            <div>
                              <label className="portal-label" htmlFor={`anomaly-note-${anomaly.id}`}>
                                Note (optional)
                              </label>
                              <input
                                id={`anomaly-note-${anomaly.id}`}
                                className="portal-input"
                                value={draft.note}
                                onChange={(event) =>
                                  setAnomalyDrafts((current) => ({
                                    ...current,
                                    [anomaly.id]: { ...draft, note: event.target.value },
                                  }))
                                }
                                maxLength={2000}
                              />
                            </div>
                          </div>
                          <div className="console-form__row">
                            <button
                              type="button"
                              className="portal-btn portal-btn--ghost portal-btn--sm"
                              disabled={busy}
                              onClick={() => void resolveAnomaly(anomaly)}
                            >
                              Resolve anomaly
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="portal-card__sub">
                          Open. Your role can read anomalies but not resolve them.
                        </p>
                      )
                    ) : (
                      <p className="portal-card__sub">
                        Resolved {dateOf(anomaly.resolved_at)} · {anomaly.resolution}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <h3 className="console-subhead">Decision</h3>
          {detail.latestReview === null ? (
            <p className="portal-card__sub">No decision is recorded for this document.</p>
          ) : (
            <p className="portal-card__sub">
              Last decision {detail.latestReview.decision} on {dateOf(detail.latestReview.created_at)}
              {detail.latestReview.notes === null ? '' : ` · ${detail.latestReview.notes}`}
            </p>
          )}
          {canDecide ? (
            <div className="console-form">
              <div>
                <label className="portal-label" htmlFor="certificate-review-note">
                  Review note or rejection reason
                </label>
                <textarea
                  id="certificate-review-note"
                  className="portal-textarea"
                  rows={3}
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={2000}
                  placeholder="Required to reject. Recorded with the decision."
                />
              </div>
              <p className="portal-card__sub">
                Approval is a whole-document decision. The domain refuses it unless every material
                field is at or above 0.90 and no ERROR anomaly is open; that refusal is shown here
                exactly as the API returns it.
              </p>
              <div className="console-form__row">
                <button
                  type="button"
                  className="portal-btn portal-btn--gold"
                  disabled={busy}
                  onClick={() => void decide('APPROVE')}
                >
                  {busy ? 'Recording…' : 'Approve and verify'}
                </button>
                <button
                  type="button"
                  className="portal-btn portal-btn--danger"
                  disabled={busy}
                  onClick={() => void decide('REJECT')}
                >
                  Reject certificate
                </button>
              </div>
            </div>
          ) : (
            <ConsoleNotice tone="info">
              Your role can read this document but not decide it. The decision requires the
              certificate approval capability.
            </ConsoleNotice>
          )}
        </section>
      ) : detailLoading ? (
        <ConsoleSectionSkeleton label="Loading the certificate" rows={5} />
      ) : loading ? (
        <ConsoleSectionSkeleton label="Loading the certificate queue" />
      ) : error !== null ? (
        <EmptyState
          title={
            error.toLowerCase().includes('not permitted')
              ? 'Not permitted for your role'
              : 'The certificate queue could not be read'
          }
          action={
            <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void loadQueue()}>
              Try again
            </button>
          }
        >
          <p>{error}</p>
        </EmptyState>
      ) : queue.length === 0 ? (
        <EmptyState title="No certificates awaiting review">
          <p>
            A document appears here when its verification status is unverified, extracted or
            cross-checked. Verified and rejected documents are terminal.
          </p>
        </EmptyState>
      ) : (
        <>
          <div className="portal-grid--stats">
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Awaiting review</span>
              <span className="portal-stat__value">{total}</span>
              <span className="portal-stat__meta">Counted by the server, all pages</span>
            </div>
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Open ERROR anomalies</span>
              <span className="portal-stat__value">{withError}</span>
              <span className="portal-stat__meta">On this page of the queue</span>
            </div>
            <div className="portal-card portal-stat">
              <span className="portal-stat__label">Below 0.90</span>
              <span className="portal-stat__value">{belowThreshold}</span>
              <span className="portal-stat__meta">Lowest field on this page</span>
            </div>
          </div>

          <div className="portal-card portal-table-wrap" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">Certificates awaiting review, anomalies first</caption>
              <thead>
                <tr>
                  <th scope="col" data-sticky>Certificate</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Overall</th>
                  <th scope="col" className="num">Lowest field</th>
                  <th scope="col" className="num">Anomalies</th>
                  <th scope="col">Open</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((row) => (
                  <tr key={row.id}>
                    <td data-sticky>
                      <span className="strong">{row.lab_name ?? 'Unnamed laboratory'}</span>
                      <span className="dim">{row.certificate_number ?? row.id.slice(0, 8)}</span>
                    </td>
                    <td>{row.subject_ref ?? '—'}</td>
                    <td>
                      <span className={badgeClass(row.verification_status)}>
                        {statusLabel(row.verification_status)}
                      </span>
                    </td>
                    <td className="num">{percent(row.confidence_overall)}</td>
                    <td className="num">{percent(row.min_confidence)}</td>
                    <td className="num">
                      {row.open_error_anomalies} error · {row.open_warn_anomalies} warning
                    </td>
                    <td>
                      <button
                        type="button"
                        className="portal-btn portal-btn--ghost portal-btn--sm"
                        aria-label={`Review certificate ${row.certificate_number ?? row.id}`}
                        onClick={() => void openCertificate(row.id)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
