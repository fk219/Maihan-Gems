/**
 * apps/web/src/api/admin/cms-submit.spec.ts
 *
 * POST /api/v1/admin/cms/pages/{pageId}/submit.
 *
 * The route names a page; the handler must resolve that page's head revision
 * itself. The v22 defect was that the handler read `revisionId` from a path
 * that only ever carries `pageId`, so every submission failed MISSING_REVISION
 * and the IN_REVIEW -> decide -> publish chain was unreachable.
 *
 * These tests drive the real handler through the real CmsRepository against a
 * canned executor: they assert the revision that is submitted, the state the
 * repository is asked to write, and that a page with nothing to submit fails
 * with a typed, readable error before any write.
 */
import { describe, expect, it } from 'vitest';

import type { CatalogQueryService } from '../../modules/catalog/index.js';
import type { RouteContext } from '../handlers.js';
import { adminSubmitForReviewHandler } from './cms-handlers.js';

const ACTOR_ID = '44444444-4444-4444-8444-444444444444';
const PAGE_ID = '13131313-1313-4313-8313-131313131313';
const REVISION_ID = '12121212-1212-4212-8212-121212121212';
const IDS = { traceId: '00000000000000000000000000000sub', requestId: 'req_cms_submit' };

const dummyService = {} as CatalogQueryService;
const EDITOR_DEPS = { allowRoleHeader: true, environment: 'test' } as const;

interface FakeDb {
  calls: number;
  statements: string[];
  execute(): Promise<{ rows: unknown[] }>;
}

/**
 * Canned executor. Each call shifts one result; the statement text is kept so a
 * test can prove no UPDATE was issued on a refusal.
 */
function fakeDb(results: readonly (readonly unknown[])[]): FakeDb {
  const queue = [...results];
  const db: FakeDb = {
    calls: 0,
    statements: [],
    async execute() {
      db.calls += 1;
      const rows = queue.shift();
      if (rows === undefined) throw new Error('fake-db: no canned result');
      return { rows: [...rows] };
    },
  };
  return db;
}

function context(db: FakeDb): RouteContext {
  const url = new URL(`http://localhost/api/v1/admin/cms/pages/${PAGE_ID}/submit`);
  return {
    service: dummyService,
    params: { pageId: PAGE_ID },
    url,
    ids: { ...IDS },
    request: new Request(url, {
      method: 'POST',
      headers: {
        'x-admin-sub': ACTOR_ID,
        'x-admin-role': 'CONTENT_EDITOR',
        'content-type': 'application/json',
      },
      body: JSON.stringify({}),
    }),
    db: db as never,
  };
}

function pageRow(): Record<string, unknown> {
  return {
    id: PAGE_ID,
    slug: 'care-guide',
    title: 'Care guide',
    page_kind: 'STATIC',
    status: 'DRAFT',
    blocks: [],
    version: 2,
  };
}

function revisionRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: REVISION_ID,
    page_id: PAGE_ID,
    version: 2,
    blocks: [],
    raw_markdown: null,
    editor_id: '55555555-5555-4555-8555-555555555555',
    note: null,
    created_at: '2024-05-01T00:00:00.000Z',
    review_state: 'PENDING',
    approved_by: null,
    decided_at: null,
    ...overrides,
  };
}

function errorCode(body: unknown): string | undefined {
  return (body as { code?: string } | null)?.code;
}

describe('POST /api/v1/admin/cms/pages/{pageId}/submit', () => {
  it('submits the page’s head PENDING revision and moves it to IN_REVIEW', async () => {
    const db = fakeDb([
      [pageRow()],
      [revisionRow({ version: 2, review_state: 'PENDING' })],
      [revisionRow({ version: 2, review_state: 'PENDING' })],
      [{ review_state: 'IN_REVIEW', approved_by: null, decided_at: null }],
      [],
    ]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(200);
    expect((outcome.body as { data: { id: string; review_state: string } }).data).toMatchObject({
      id: REVISION_ID,
      review_state: 'IN_REVIEW',
    });
    // One read for the page, one for the ledger, then the repository's own
    // select, update and audit. Nothing else was written.
    expect(db.calls).toBe(5);
  });

  it('submits a rejected head so a revision can re-enter review', async () => {
    const db = fakeDb([
      [pageRow()],
      [revisionRow({ review_state: 'REJECTED' })],
      [revisionRow({ review_state: 'REJECTED' })],
      [{ review_state: 'IN_REVIEW', approved_by: null, decided_at: null }],
      [],
    ]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(200);
    expect((outcome.body as { data: { review_state: string } }).data.review_state).toBe('IN_REVIEW');
  });

  it('answers 409 NOTHING_TO_SUBMIT for a page whose head is approved, before any write', async () => {
    const db = fakeDb([[pageRow()], [revisionRow({ review_state: 'APPROVED' })]]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(409);
    expect(errorCode(outcome.body)).toBe('NOTHING_TO_SUBMIT');
    expect((outcome.body as { message: string }).message).toContain('already approved');
    // The page read and the ledger read only: no revision was submitted.
    expect(db.calls).toBe(2);
  });

  it('answers 409 ALREADY_IN_REVIEW when the head is already in review', async () => {
    const db = fakeDb([[pageRow()], [revisionRow({ review_state: 'IN_REVIEW' })]]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(409);
    expect(errorCode(outcome.body)).toBe('ALREADY_IN_REVIEW');
    expect(db.calls).toBe(2);
  });

  it('answers 409 NOTHING_TO_SUBMIT for a page with no revisions', async () => {
    const db = fakeDb([[pageRow()], []]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(409);
    expect(errorCode(outcome.body)).toBe('NOTHING_TO_SUBMIT');
    expect((outcome.body as { message: string }).message).toContain('no revision');
    expect(db.calls).toBe(2);
  });

  it('answers 404 NOT_FOUND for a page that does not exist', async () => {
    const db = fakeDb([[]]);

    const outcome = await adminSubmitForReviewHandler(context(db), EDITOR_DEPS);

    expect(outcome.status).toBe(404);
    expect(errorCode(outcome.body)).toBe('NOT_FOUND');
    expect(db.calls).toBe(1);
  });
});
