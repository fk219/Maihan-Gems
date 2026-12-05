'use client';

/**
 * apps/web/src/components/mgh/operator/screens/CmsScreen.tsx
 *
 * CMS page lifecycle inside the console frame: list by workflow state, create
 * a draft, read a page's revisions, submit the head revision for review, decide
 * a revision, publish and archive.
 *
 * `submit` names the page, not the revision: the handler resolves the page's
 * head revision and moves it from PENDING (or REJECTED) to IN_REVIEW. The
 * screen renders the control only when the head is in one of those states and
 * prints the API's refusal verbatim for every other state.
 *
 * Endpoints:
 *   GET  /api/v1/admin/cms/pages?state=&limit=&offset=
 *   GET  /api/v1/admin/cms/pages/{pageId}
 *   POST /api/v1/admin/cms/pages
 *   POST /api/v1/admin/cms/pages/{pageId}/submit
 *   POST /api/v1/admin/cms/revisions/{revisionId}/decide
 *   POST /api/v1/admin/cms/pages/{pageId}/publish
 *   POST /api/v1/admin/cms/pages/{pageId}/archive
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Plus, X } from 'lucide-react';

import { EmptyState } from '../../../system/EmptyState.js';
import { adminApi } from '../admin-api.js';
import type { ConsoleGrants } from '../admin-nav.js';
import { badgeClass, statusLabel } from '../console-labels.js';
import {
  ConsoleFact,
  ConsoleNotice,
  ConsoleSectionHead,
  ConsoleSectionSkeleton,
} from '../console-parts.js';
import type { NoticeTone } from '../console-parts.js';

interface PageRow {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly page_kind: string;
  readonly status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  readonly blocks: unknown;
  readonly version: number;
}

type RevisionState = 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

interface RevisionRow {
  readonly id: string;
  readonly page_id: string;
  readonly version: number;
  readonly blocks: unknown;
  readonly raw_markdown: string | null;
  readonly editor_id: string | null;
  readonly note: string | null;
  readonly created_at?: string;
  readonly review_state?: RevisionState | null;
  readonly approved_by?: string | null;
  readonly decided_at?: string | null;
}

interface PageDetail extends PageRow {
  readonly revisions: readonly RevisionRow[];
}

type Notice = { readonly tone: NoticeTone; readonly text: string } | null;
type StateFilter = 'ALL' | 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED';

/**
 * Mirrors the `PAGE_KINDS` enum in `api/admin/cms-handlers.ts`; the handler does
 * not export it, and a free-text kind would be refused by the same enum.
 */
const PAGE_KINDS = [
  'STATIC',
  'EDUCATION',
  'BLOG',
  'POLICY',
  'LANDING',
  'SHOWROOM',
  'BUYING_GUIDE',
  'CERTIFICATE_GUIDE',
] as const;

const KIND_LABELS: Record<string, string> = {
  STATIC: 'Static',
  EDUCATION: 'Education',
  BLOG: 'Blog',
  POLICY: 'Policy',
  LANDING: 'Landing',
  SHOWROOM: 'Showroom',
  BUYING_GUIDE: 'Buying guide',
  CERTIFICATE_GUIDE: 'Certificate guide',
};

const dateOf = (value: string | null | undefined): string =>
  value === null || value === undefined
    ? '—'
    : new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const revisionLabel = (state: RevisionState | null | undefined): string =>
  state === null || state === undefined ? 'No review state' : statusLabel(state);

export function CmsScreen({ grants }: { readonly grants: ConsoleGrants | null }): React.JSX.Element {
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<StateFilter>('ALL');
  const [pages, setPages] = useState<readonly PageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<PageDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewNote, setReviewNote] = useState('');

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    slug: '',
    title: '',
    kind: 'STATIC' as (typeof PAGE_KINDS)[number],
    summary: '',
  });

  const canWrite = grants?.writeContent ?? true;
  const canApprove = grants?.approveContent ?? true;
  const canPublish = grants?.publishContent ?? true;

  const loadPages = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ limit: '100', offset: '0' });
    if (filter !== 'ALL') params.set('state', filter);
    const result = await adminApi<PageRow[]>(`/api/v1/admin/cms/pages?${params.toString()}`);
    if (result.ok) setPages(result.data);
    else {
      setPages([]);
      setError(result.message);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    void loadPages();
  }, [loadPages]);

  const openPage = useCallback(async (pageId: string): Promise<void> => {
    setDetailLoading(true);
    setNotice(null);
    const result = await adminApi<PageDetail>(`/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}`);
    setDetailLoading(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setDetail(result.data);
    setReviewNote('');
  }, []);

  const refreshDetail = useCallback(async (pageId: string): Promise<void> => {
    const result = await adminApi<PageDetail>(`/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}`);
    if (result.ok) setDetail(result.data);
  }, []);

  const createPage = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const slug = form.slug.trim();
    const title = form.title.trim();
    if (slug.length === 0 || title.length === 0) {
      setNotice({ tone: 'error', text: 'A slug and a title are required.' });
      return;
    }
    const summary = form.summary.trim();
    const blocks =
      summary.length === 0
        ? []
        : [
            {
              id: 'intro',
              type: 'RICH_TEXT',
              props: { markdown: summary },
              visibility: { visibleTo: 'ALL' },
            },
          ];

    setBusy(true);
    setNotice(null);
    const result = await adminApi<PageRow>('/api/v1/admin/cms/pages', {
      method: 'POST',
      body: JSON.stringify({ slug, title, pageKind: form.kind, blocks }),
    });
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({ tone: 'good', text: `Created ${result.data.title} as a draft.` });
    setCreating(false);
    setForm({ slug: '', title: '', kind: 'STATIC', summary: '' });
    await loadPages();
    await openPage(result.data.id);
  };

  const submitForReview = async (revision: RevisionRow): Promise<void> => {
    if (detail === null) return;
    setBusy(true);
    setNotice(null);
    const result = await adminApi<RevisionRow>(
      `/api/v1/admin/cms/pages/${encodeURIComponent(detail.id)}/submit`,
      { method: 'POST' },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({ tone: 'good', text: `Revision ${revision.version} submitted for review.` });
    await refreshDetail(detail.id);
    await loadPages();
  };

  const decideRevision = async (revision: RevisionRow, approve: boolean): Promise<void> => {    if (detail === null) return;
    const text = reviewNote.trim();
    if (!approve && text.length === 0) {
      setNotice({ tone: 'error', text: 'A reason is required to reject a revision.' });
      return;
    }
    if (
      !window.confirm(
        approve
          ? `Approve revision ${revision.version} of ${detail.title}? A trust-bearing page must be approved by someone other than its editor.`
          : `Reject revision ${revision.version} of ${detail.title}? The revision stays in the ledger.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await adminApi<RevisionRow>(
      `/api/v1/admin/cms/revisions/${encodeURIComponent(revision.id)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify({ approve, ...(text.length === 0 ? {} : { note: text }) }),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({
      tone: 'good',
      text: `Revision ${revision.version} ${approve ? 'approved' : 'rejected'}.`,
    });
    setReviewNote('');
    await refreshDetail(detail.id);
    await loadPages();
  };

  const publishPage = async (): Promise<void> => {
    if (detail === null) return;
    setBusy(true);
    setNotice(null);
    const result = await adminApi<PageRow>(
      `/api/v1/admin/cms/pages/${encodeURIComponent(detail.id)}/publish`,
      { method: 'POST' },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({ tone: 'good', text: `Published ${result.data.title}.` });
    await refreshDetail(detail.id);
    await loadPages();
  };

  const archivePage = async (): Promise<void> => {
    if (detail === null) return;
    if (!window.confirm(`Archive ${detail.title}? The page leaves the public site and only its ledger remains.`)) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await adminApi<PageRow>(
      `/api/v1/admin/cms/pages/${encodeURIComponent(detail.id)}/archive`,
      { method: 'POST' },
    );
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: 'error', text: result.message });
      return;
    }
    setNotice({ tone: 'good', text: `Archived ${result.data.title}.` });
    await refreshDetail(detail.id);
    await loadPages();
  };

  const counts = useMemo(() => {
    const tally = { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 };
    for (const page of pages) tally[page.status] += 1;
    return tally;
  }, [pages]);

  const headRevision = detail?.revisions.at(0) ?? null;
  const headApproved = headRevision?.review_state === 'APPROVED';
  const headInReview = headRevision?.review_state === 'IN_REVIEW';
  const submittableRevision =
    headRevision !== null && (headRevision.review_state === 'PENDING' || headRevision.review_state === 'REJECTED')
      ? headRevision
      : null;

  return (
    <div className="portal-section console-screen">
      <ConsoleSectionHead
        kicker="Content"
        title="Pages"
        sub="Draft, review, publish and archive the editorial surface. Trust-bearing kinds need two people."
      >
        {canWrite ? (
          <button
            type="button"
            className="portal-btn portal-btn--gold"
            onClick={() => {
              setCreating((open) => !open);
              setNotice(null);
            }}
          >
            <Plus /> {creating ? 'Close' : 'New page'}
          </button>
        ) : null}
      </ConsoleSectionHead>

      {notice === null ? null : <ConsoleNotice tone={notice.tone}>{notice.text}</ConsoleNotice>}

      {creating ? (
        <form className="portal-card portal-card--pad console-form" onSubmit={(event) => void createPage(event)}>
          <h2 className="portal-card__title">New page</h2>
          <div className="console-form__grid">
            <div>
              <label className="portal-label" htmlFor="cms-title">
                Title
              </label>
              <input
                id="cms-title"
                className="portal-input"
                value={form.title}
                onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))}
                maxLength={160}
                required
              />
            </div>
            <div>
              <label className="portal-label" htmlFor="cms-slug">
                Slug
              </label>
              <input
                id="cms-slug"
                className="portal-input portal-input--mono"
                value={form.slug}
                onChange={(event) => setForm((value) => ({ ...value, slug: event.target.value }))}
                maxLength={120}
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                placeholder="care-guide"
                required
              />
            </div>
            <div>
              <label className="portal-label" htmlFor="cms-kind">
                Page kind
              </label>
              <select
                id="cms-kind"
                className="portal-select"
                value={form.kind}
                onChange={(event) =>
                  setForm((value) => ({ ...value, kind: event.target.value as (typeof PAGE_KINDS)[number] }))
                }
              >
                {PAGE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_LABELS[kind] ?? kind}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="portal-label" htmlFor="cms-summary">
              Opening text (optional)
            </label>
            <textarea
              id="cms-summary"
              className="portal-textarea"
              rows={4}
              value={form.summary}
              onChange={(event) => setForm((value) => ({ ...value, summary: event.target.value }))}
              maxLength={50000}
              placeholder="Stored as one rich-text block. Leave empty to create an empty draft."
            />
          </div>
          <p className="portal-card__sub">
            The page is created as a draft. It cannot publish until a revision is approved by a
            second person.
          </p>
          <div className="console-form__row">
            <button type="submit" className="portal-btn portal-btn--gold" disabled={busy}>
              {busy ? 'Creating…' : 'Create draft'}
            </button>
            <button
              type="button"
              className="portal-btn portal-btn--ghost"
              disabled={busy}
              onClick={() => setCreating(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {detail !== null ? (
        <section className="portal-card portal-card--pad" aria-labelledby="cms-detail-title">
          <div className="portal-inline" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="portal-btn portal-btn--ghost portal-btn--sm"
              onClick={() => {
                setDetail(null);
                setNotice(null);
              }}
            >
              <ArrowLeft /> All pages
            </button>
            <span className={badgeClass(detail.status)}>{statusLabel(detail.status)}</span>
          </div>

          <h2 className="portal-card__title" id="cms-detail-title">
            {detail.title}
          </h2>
          <p className="portal-card__sub">
            /{detail.slug} · {KIND_LABELS[detail.page_kind] ?? detail.page_kind} · version {detail.version}
          </p>

          <div className="console-facts">
            <ConsoleFact label="Workflow status">
              <p>{statusLabel(detail.status)}</p>
            </ConsoleFact>
            <ConsoleFact label="Head revision">
              <p>
                {headRevision === null
                  ? 'No revision yet.'
                  : `v${headRevision.version} · ${revisionLabel(headRevision.review_state)}`}
              </p>
            </ConsoleFact>
            <ConsoleFact label="Next step">
              <p>
                {headRevision === null
                  ? 'Editing the blocks creates a proposed revision.'
                  : headApproved
                    ? 'The head is approved; publish the page.'
                    : headInReview
                      ? 'A content publisher decides the revision.'
                      : 'Submit the head revision for review.'}
              </p>
            </ConsoleFact>
          </div>

          {submittableRevision === null ? null : (
            <ConsoleNotice tone="info">
              Revision {submittableRevision.version} is {revisionLabel(submittableRevision.review_state)}.
              Submitting moves it to In review; the decision stays with a content publisher.
            </ConsoleNotice>
          )}

          {headInReview ? (
            <ConsoleNotice tone="info">
              Revision {headRevision?.version} is in review. The decision controls are in the ledger row
              below and appear only for a role that may decide.
            </ConsoleNotice>
          ) : null}

          <div className="portal-card portal-table-wrap" tabIndex={0}>
            <table className="portal-table">
              <caption className="visually-hidden">Revisions of {detail.title}</caption>
              <thead>
                <tr>
                  <th scope="col">Version</th>
                  <th scope="col">Review</th>
                  <th scope="col">Note</th>
                  <th scope="col">Created</th>
                  <th scope="col">Decision</th>
                </tr>
              </thead>
              <tbody>
                {detail.revisions.map((revision) => (
                  <tr key={revision.id}>
                    <td className="mono">v{revision.version}</td>
                    <td>
                      <span className={badgeClass(revision.review_state ?? 'DRAFT')}>
                        {revisionLabel(revision.review_state)}
                      </span>
                    </td>
                    <td>
                      <span className="console-clamp">{revision.note ?? '—'}</span>
                    </td>
                    <td>{dateOf(revision.created_at)}</td>
                    <td>
                      {revision.review_state === 'IN_REVIEW' && canApprove ? (
                        <span className="console-form__row">
                          <button
                            type="button"
                            className="portal-btn portal-btn--gold portal-btn--sm"
                            disabled={busy}
                            onClick={() => void decideRevision(revision, true)}
                          >
                            <Check /> Approve
                          </button>
                          <button
                            type="button"
                            className="portal-btn portal-btn--danger portal-btn--sm"
                            disabled={busy}
                            onClick={() => void decideRevision(revision, false)}
                          >
                            <X /> Reject
                          </button>
                        </span>
                      ) : (
                        <span className="dim">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {detail.revisions.length === 0 ? (
              <EmptyState title="No revisions yet">
                <p>
                  A revision is created when the page blocks are edited. A page with no revision has
                  nothing to review or publish.
                </p>
              </EmptyState>
            ) : null}
          </div>

          {detail.revisions.some((revision) => revision.review_state === 'IN_REVIEW') && canApprove ? (
            <div className="console-form">
              <div>
                <label className="portal-label" htmlFor="cms-review-note">
                  Review note or rejection reason
                </label>
                <textarea
                  id="cms-review-note"
                  className="portal-textarea"
                  rows={3}
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={500}
                  placeholder="Required to reject; recorded with the decision."
                />
              </div>
            </div>
          ) : null}

          {canWrite && submittableRevision !== null ? (
            <div className="console-form__row">
              <button
                type="button"
                className="portal-btn portal-btn--gold"
                disabled={busy}
                onClick={() => void submitForReview(submittableRevision)}
              >
                {busy ? 'Working…' : `Submit revision ${submittableRevision.version} for review`}
              </button>
            </div>
          ) : null}

          <div className="console-form__row">
            {canPublish ? (
              <>
                <button
                  type="button"
                  className="portal-btn portal-btn--gold"
                  disabled={busy || !headApproved || detail.status === 'PUBLISHED'}
                  onClick={() => void publishPage()}
                >
                  {busy ? 'Working…' : 'Publish approved revision'}
                </button>
                <button
                  type="button"
                  className="portal-btn portal-btn--danger"
                  disabled={busy || detail.status !== 'PUBLISHED'}
                  onClick={() => void archivePage()}
                >
                  Archive page
                </button>
              </>
            ) : (
              <ConsoleNotice tone="info">
                Publishing and archiving require the content publisher capability. Your role can read
                and edit.
              </ConsoleNotice>
            )}
          </div>
          {!headApproved && detail.status !== 'PUBLISHED' ? (
            <p className="portal-card__sub">
              Publish is unavailable until the head revision is approved. The API refuses anything
              else; this control mirrors that rule and does not pre-empt it.
            </p>
          ) : null}
        </section>
      ) : null}

      {detailLoading ? <ConsoleSectionSkeleton label="Loading the page" rows={4} /> : null}

      {detail === null && !detailLoading ? (
        <>
          <div className="portal-inline">
            <div className="portal-seg" role="group" aria-label="Page workflow state">
              {(['ALL', 'DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`portal-seg__item ${filter === value ? 'is-active' : ''}`}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {value === 'ALL' ? 'All' : value === 'IN_REVIEW' ? 'In review' : value === 'PUBLISHED' ? 'Published' : value === 'ARCHIVED' ? 'Archived' : 'Draft'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <ConsoleSectionSkeleton label="Loading pages" />
          ) : error !== null ? (
            <EmptyState
              title={
                error.toLowerCase().includes('not permitted')
                  ? 'Not permitted for your role'
                  : 'The page list could not be read'
              }
              action={
                <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => void loadPages()}>
                  Try again
                </button>
              }
            >
              <p>{error}</p>
            </EmptyState>
          ) : pages.length === 0 ? (
            <EmptyState
              title="No pages in this view"
              action={
                canWrite ? (
                  <button type="button" className="portal-btn portal-btn--ghost portal-btn--sm" onClick={() => setCreating(true)}>
                    Create the first page
                  </button>
                ) : undefined
              }
            >
              <p>
                {filter === 'ALL'
                  ? 'The CMS has no pages yet. A page starts as a draft.'
                  : 'No page currently sits in this workflow state.'}
              </p>
            </EmptyState>
          ) : (
            <>
              <div className="portal-grid--stats">
                <div className="portal-card portal-stat">
                  <span className="portal-stat__label">Pages in view</span>
                  <span className="portal-stat__value">{pages.length}</span>
                  <span className="portal-stat__meta">Newest first, 100 per page</span>
                </div>
                <div className="portal-card portal-stat">
                  <span className="portal-stat__label">Draft</span>
                  <span className="portal-stat__value">{counts.DRAFT}</span>
                  <span className="portal-stat__meta">Not on the public site</span>
                </div>
                <div className="portal-card portal-stat">
                  <span className="portal-stat__label">Published</span>
                  <span className="portal-stat__value">{counts.PUBLISHED}</span>
                  <span className="portal-stat__meta">Live with an approved revision</span>
                </div>
                <div className="portal-card portal-stat">
                  <span className="portal-stat__label">Archived</span>
                  <span className="portal-stat__value">{counts.ARCHIVED}</span>
                  <span className="portal-stat__meta">Retained in the ledger</span>
                </div>
              </div>

              <div className="portal-card portal-table-wrap" tabIndex={0}>
                <table className="portal-table">
                  <caption className="visually-hidden">CMS pages</caption>
                  <thead>
                    <tr>
                      <th scope="col" data-sticky>Page</th>
                      <th scope="col">Slug</th>
                      <th scope="col">Kind</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num">Version</th>
                      <th scope="col">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pages.map((page) => (
                      <tr key={page.id}>
                        <td data-sticky>
                          <span className="strong">{page.title}</span>
                        </td>
                        <td className="mono">/{page.slug}</td>
                        <td>{KIND_LABELS[page.page_kind] ?? page.page_kind}</td>
                        <td>
                          <span className={badgeClass(page.status)}>{statusLabel(page.status)}</span>
                        </td>
                        <td className="num">{page.version}</td>
                        <td>
                          <button
                            type="button"
                            className="portal-btn portal-btn--ghost portal-btn--sm"
                            aria-label={`Open page ${page.title}`}
                            onClick={() => void openPage(page.id)}
                          >
                            Open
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
      ) : null}
    </div>
  );
}
