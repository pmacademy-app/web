/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Audit 2026-11-17 #2: the "request changes" loop must not go silent after the first round.
 *
 * One in-memory capstone row goes through the real submit code: submit, a review that
 * requests changes, resubmit. The resubmission must sit in the admin "awaiting review"
 * segment (status 'submitted' AND reviewed_at IS NULL) until reviewed. The review side and
 * its per-revision notifications are tested in the admin console repository.
 */
import { describe, it, expect, vi } from 'vitest'

const dispatchMock = vi.hoisted(() =>
  vi.fn<(event: unknown) => Promise<{ dispatched: boolean }>>(async () => ({ dispatched: true }))
)
vi.mock('@/lib/notifications/dispatcher', () => ({
  globalNotificationDispatcher: { dispatch: (e: unknown) => dispatchMock(e) },
}))
vi.mock('@/lib/notifications/events/connectors', () => ({ initializeNotificationConnectors: vi.fn() }))
vi.mock('@/lib/events/product-events', () => ({ trackProductEvent: vi.fn(async () => {}) }))
vi.mock('@/lib/xp/xp-service', () => ({ awardXp: vi.fn(async () => {}), hasXpEvent: vi.fn(async () => true) }))
vi.mock('@/lib/xp/xp', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getRuntimeXpValues: vi.fn(async () => ({ CAPSTONE_SUBMITTED: 150 })),
}))
vi.mock('@/lib/streaks/streaks-db', () => ({ updateUserStreak: vi.fn(async () => {}) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { submitCapstoneAction } from '@/lib/capstones/capstones-db'

const CONTENT = `
# Product Opportunity Brief: Customer Activation & Retention Improvement

## 1. Problem Statement
The user onboarding dropoff rate is currently 42% within the first 14 days. Customers report feeling overwhelmed by excessive initial configuration steps and lack of clear progress indicators. Solving this will unlock immediate customer retention and increase core product engagement.

## 2. Jobs-To-Be-Done (JTBD)
When a new product manager signs up for our workspace, they want a guided, friction-free onboarding checklist so that they can configure their first project dashboard in under 5 minutes without consulting engineering support.

## 3. Target Personas & User Segment
Our primary user is the Early Career Product Manager and Senior PM transitioning into SaaS. Their main operational constraint is limited setup time during intense work sprints. Secondary persona is the Associate PM learning foundational frameworks.

## 4. Success Metrics & Guardrails
- Primary Metric: 14-day user onboarding completion rate increases from 58% to 80%.
- Secondary Metric: Time to first completed project deliverable drops from 25 minutes to 6 minutes.
- Guardrail Metric: User support ticket submissions regarding setup must not exceed 3% of new signups.
`.repeat(2)

type Result = () => { data: unknown; error: unknown }

/**
 * A permissive chain: every builder call returns itself, awaiting it yields `result`, and
 * `single`/`maybeSingle` yield `singleResult` (defaults to `result`).
 */
function chain(result: Result, singleResult: Result = result): any {
  const c: any = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'then') return (resolve: any, reject: any) => Promise.resolve(result()).then(resolve, reject)
        if (prop === 'single' || prop === 'maybeSingle') return async () => singleResult()
        return () => c
      },
    }
  )
  return c
}

/** One capstone row for the learner submit path. */
function createDb(initial: Record<string, unknown>) {
  const row: Record<string, unknown> = { ...initial }
  const client: any = {
    rpc: async () => ({ data: null, error: null }),
    from: (table: string) => {
      if (table === 'users') {
        return chain(() => ({ data: { email: 'a@example.com', name: 'A', username: 'a', is_portfolio_public: false }, error: null }))
      }
      if (table !== 'capstone_submissions') return chain(() => ({ data: null, error: null }))
      return {
        select: () =>
          chain(
            () => ({ data: [{ ...row }], error: null }),
            () => ({ data: { ...row }, error: null })
          ),
        update: (payload: Record<string, unknown>) => {
          Object.assign(row, payload)
          return chain(
            () => ({ data: [{ ...row }], error: null }),
            () => ({ data: { ...row }, error: null })
          )
        },
      }
    },
  }
  return { client, row }
}

/** The admin queue's awaiting segment (status submitted and not yet reviewed). */
const isAwaiting = (row: Record<string, unknown>) => row.status === 'submitted' && row.reviewed_at == null

/** Stands in for an admin review (the review service lives in the admin console repository). */
function applyReview(row: Record<string, unknown>, action: 'request_changes' | 'reject') {
  const reviewedAt = new Date().toISOString()
  // As in the admin console: only the first review of a version stamps the date.
  if (row.status !== 'reviewed') row.reviewed_at = reviewedAt
  row.status = 'reviewed'
  row.reviewed_by = 'admin-1'
  row.review_history = [...((row.review_history as unknown[]) ?? []), { action, reviewed_at: reviewedAt }]
}

describe('capstone resubmission loop (audit #2)', () => {
  it('keeps one history entry per review, though the column and the entry write the date differently', async () => {
    const { client, row } = createDb({
      id: 'cap-1', user_id: 'learner-1', module_slug: 'foundations', status: 'reviewed', content: 'v1',
      reviewed_at: '2026-12-01T10:00:00.123+00:00', review_history: [{ action: 'request_changes', reviewed_at: '2026-12-01T10:00:00.123Z' }],
    })

    await submitCapstoneAction(client, 'learner-1', 'foundations', CONTENT)

    expect(row.review_history).toHaveLength(1)
  })

  it('does not overwrite a second review that lands during the resubmit', async () => {
    const { client, row } = createDb({
      id: 'cap-1', user_id: 'learner-1', module_slug: 'foundations', status: 'reviewed', content: 'v1',
      reviewed_at: '2026-12-01T00:00:00Z', review_history: [{ action: 'request_changes', reviewed_at: '2026-12-01T00:00:00Z' }],
    })
    const from = client.from
    client.from = (table: string) => {
      const builder = from(table)
      if (table !== 'capstone_submissions') return builder
      return {
        ...builder,
        update: () => {
          applyReview(row, 'request_changes')
          const filters: Array<[string, unknown]> = []
          // PostgREST reads `column->1` as the second item, null when there is none.
          const read = (column: string) => {
            const [name, index] = column.split('->')
            return index === undefined ? row[name] : ((row[name] as unknown[])[Number(index)] ?? null)
          }
          const write: any = {
            eq: (column: string, value: unknown) => (filters.push([column, value]), write),
            is: (column: string, value: unknown) => (filters.push([column, value]), write),
            select: () => write,
            maybeSingle: async () => ({ data: filters.every(([c, v]) => read(c) === v) ? { ...row } : null, error: null }),
          }
          return write
        },
      }
    }

    await expect(submitCapstoneAction(client, 'learner-1', 'foundations', CONTENT)).rejects.toMatchObject({ status: 409 })
    expect(row.review_history).toHaveLength(2)
  })

  it('puts a resubmission after a review back in the awaiting queue, keeping the history', async () => {
    const { client, row } = createDb({
      id: 'sub-1',
      user_id: 'learner-1',
      module_slug: 'foundations',
      status: 'draft',
      is_public: false,
      content: CONTENT,
      submitted_at: '2026-11-01T00:00:00Z',
      reviewed_at: null,
      reviewed_by: null,
      revision_count: 0,
      review_history: [],
      review_scores: null,
      review_feedback: null,
    })

    // Submit.
    expect((await submitCapstoneAction(client, 'learner-1', 'foundations', CONTENT)).success).toBe(true)
    expect(isAwaiting(row)).toBe(true)

    // Request changes (first review).
    applyReview(row, 'request_changes')
    expect(isAwaiting(row)).toBe(false)

    // Resubmit: back in the awaiting queue, previous review kept in history.
    expect((await submitCapstoneAction(client, 'learner-1', 'foundations', CONTENT)).success).toBe(true)
    expect(row.status).toBe('submitted')
    expect(row.revision_count).toBe(1)
    expect(row.reviewed_at).toBeNull()
    expect(row.reviewed_by).toBeNull()
    expect(isAwaiting(row)).toBe(true)
    expect((row.review_history as unknown[]).length).toBe(1)
  })
})
