/**
 * RED-PHASE COVERAGE (audit B1, B2, B3) — these tests are expected to FAIL until
 * provider failover is implemented in the queue path.
 *
 * `processEmailQueue()` resolves exactly ONE provider via `getActiveEmailProvider()`
 * and sends through it. When that provider fails — for any reason, including Brevo
 * credit exhaustion — the item is deferred by `handleRetryableFailure()` and the next
 * run resolves the SAME provider again. The second registered provider is never
 * attempted. That is the real reason "Resend fallback isn't working": the fallback
 * logic in `lib/email.ts` is not on this code path at all.
 *
 * Design note: the provider layer (`lib/notifications/providers`) is deliberately NOT
 * mocked here. Faking `getActiveEmailProvider` would test our own mock instead of the
 * real selection-and-failover behavior. Only true boundaries are faked — the database,
 * the automations/settings reads, and template rendering — so failover is exercised
 * end-to-end at the `fetch` boundary, exactly as it runs in production.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase'
import * as supabaseModule from '../supabase'

// NOTE: vi.mock() paths resolve relative to THIS file (apps/web/lib/__tests__/),
// not relative to processor.ts (apps/web/lib/notifications/queue/).
vi.mock('@/lib/notifications/frequency-cap', () => import('./helpers/no-frequency-history'))
vi.mock('../notifications/feature-flags/service', () => ({
  globalFeatureFlagService: {
    isEnabled: vi.fn(() => true),
    // The processor reads flags through the DB-backed async path so an admin kill
    // switch takes effect across serverless instances; these suites are not about
    // flag resolution, so both entry points simply report "enabled".
    isEnabledAsync: vi.fn(async () => true),
    ensureHydrated: vi.fn(async () => undefined),
  },
}))

// Faked to keep the daily-quota + global-pause reads deterministic, and — importantly —
// to keep `EmailAutomationsService.getState()` from issuing its own un-timed
// `GET https://api.resend.com/emails` usage probe. That probe shares a URL with the
// Resend *send* endpoint, so leaving it live would pollute the provider call counts
// these tests assert on.
const automationsState = { globalPause: false, dailyLimit: 1000 }
vi.mock('../notifications/automations/service', () => ({
  EmailAutomationsService: {
    getState: vi.fn(async () => automationsState),
    isAutomationEnabled: vi.fn(async () => true),
  },
}))

vi.mock('../../emails', () => ({
  renderEmailTemplate: vi.fn(async () => ({
    html: '<p>Welcome</p>',
    text: 'Welcome',
    subject: 'Welcome to Prodily',
  })),
}))

import { processEmailQueue } from '../notifications/queue/processor'
import { getActiveEmailProvider, globalProviderRegistry } from '../notifications/providers'
import { sendEmail } from '@/lib/email'

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeQueueRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'queue-row-1',
    user_id: 'user-1',
    to_email: 'learner@example.com',
    to_name: 'Learner',
    template_key: 'auth.welcome',
    template_variables: {},
    attempt_count: 1,
    max_attempts: 3,
    ...overrides,
  }
}

/**
 * Minimal fake Supabase client. Captures every `email_queue` update payload so the
 * final row state can be asserted, and answers the handful of reads the processor
 * and the structured logger perform.
 */
function buildFakeSupabase(opts: {
  claimedRows: Array<Record<string, unknown>>
  /** Return an error message to make this update fail. */
  onQueueUpdate?: (payload: Record<string, unknown>) => string | void
  onSuppress?: (row: Record<string, unknown>) => void
}) {
  const rpc = vi.fn(async (name: string) => {
    if (name === 'claim_email_queue_items') return { data: opts.claimedRows, error: null }
    if (name === 'increment_daily_email_quota') return { data: true, error: null }
    return { data: null, error: null }
  })

  // Terminal chain node that resolves for any read shape the processor or logger uses.
  const readChain = (): Record<string, unknown> => {
    const node: Record<string, unknown> = {}
    for (const method of ['select', 'eq', 'gte', 'in', 'order', 'limit']) {
      node[method] = () => readChain()
    }
    node.maybeSingle = async () => ({ data: null, error: null })
    node.single = async () => ({ data: null, error: null })
    node.then = undefined
    return node
  }

  const from = (table: string) => {
    if (table === 'email_queue') {
      return {
        ...readChain(),
        update: (payload: Record<string, unknown>) => ({
          eq: async () => {
            const message = opts.onQueueUpdate?.(payload)
            return { data: null, error: message ? { message } : null }
          },
        }),
      }
    }
    // email_suppressions, notification_events, email_dead_letter, system_errors, users
    // `insert` must stay chainable: the structured logger does
    // `.insert(...).select('id').maybeSingle()`, and a bare promise here would throw
    // inside logSystemError and add noise that looks like a broken harness.
    return {
      ...readChain(),
      insert: () => ({ ...readChain(), then: undefined }),
      update: () => ({ eq: async () => ({ data: null, error: null }) }),
      upsert: async (row: Record<string, unknown>) => {
        if (table === 'email_suppressions') opts.onSuppress?.(row)
        return { data: null, error: null }
      },
    }
  }

  return { rpc, from } as unknown as SupabaseClient<Database>
}

interface ProviderResponse {
  ok: boolean
  status: number
  body?: Record<string, unknown>
  /** Throw instead of responding — models a timeout or a socket-level failure. */
  throws?: Error
}

const OK_BREVO: ProviderResponse = { ok: true, status: 200, body: { messageId: 'brevo-msg-1' } }
const OK_RESEND: ProviderResponse = { ok: true, status: 200, body: { id: 'resend-msg-1' } }

/**
 * Stubs global fetch and records, in order, which provider host each SEND (POST) hit.
 * Non-POST calls are recorded separately so a stray probe can never be mistaken for
 * a delivery attempt.
 */
function stubProviderFetch(responses: { brevo?: ProviderResponse; resend?: ProviderResponse }) {
  const calls: string[] = []
  const nonSendCalls: string[] = []

  const respond = (r: ProviderResponse) => {
    if (r.throws) throw r.throws
    return { ok: r.ok, status: r.status, json: async () => r.body ?? {} }
  }

  const fn = vi.fn(async (url: string, init?: { method?: string }) => {
    const isSend = (init?.method || 'GET').toUpperCase() === 'POST'
    const host = String(url).includes('brevo.com') ? 'brevo' : String(url).includes('resend.com') ? 'resend' : 'other'

    if (!isSend) {
      nonSendCalls.push(host)
      return { ok: true, status: 200, json: async () => ({}), headers: new Headers() }
    }

    if (host === 'brevo') {
      calls.push('brevo')
      return respond(responses.brevo ?? OK_BREVO)
    }
    if (host === 'resend') {
      calls.push('resend')
      return respond(responses.resend ?? OK_RESEND)
    }
    return { ok: false, status: 404, json: async () => ({}) }
  })

  vi.stubGlobal('fetch', fn)
  return { fn, calls, nonSendCalls }
}

function timeoutError() {
  const err = new Error('The operation was aborted due to timeout')
  err.name = 'TimeoutError'
  return err
}

// ─── Suite ────────────────────────────────────────────────────────────────────

describe('processEmailQueue: Resend/Brevo provider failover by lane', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
    process.env.PRIMARY_EMAIL_PROVIDER = 'brevo'
    process.env.BREVO_API_KEY = 'brevo_test_key'
    process.env.RESEND_API_KEY = 'resend_test_key'
    process.env.BREVO_SIMULATE = 'false'
    process.env.RESEND_SIMULATE = 'false'
    // The provider classes short-circuit to a simulated success when NODE_ENV === 'test'.
    // Force 'production' so the real HTTP path (and therefore the real failover path) runs.
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    automationsState.globalPause = false
    automationsState.dailyLimit = 1000
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.unstubAllGlobals()
  })

  /** Runs one queue item against the given provider responses and returns what happened. */
  async function runOneItem(
    responses: { brevo?: ProviderResponse; resend?: ProviderResponse },
    rowOverrides: Partial<Record<string, unknown>> = {}
  ) {
    const updates: Record<string, unknown>[] = []
    const suppressed: Record<string, unknown>[] = []
    const fake = buildFakeSupabase({
      claimedRows: [makeQueueRow(rowOverrides)],
      onQueueUpdate: (p) => void updates.push(p),
      onSuppress: (row) => void suppressed.push(row),
    })
    vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue(fake)

    const probe = stubProviderFetch(responses)
    const result = await processEmailQueue(10)

    return { result, updates, suppressed, calls: probe.calls, nonSendCalls: probe.nonSendCalls }
  }

  // Lanes (lib/notifications/email-lanes.ts): a transactional queued email starts on
  // Resend and falls back to Brevo, whatever PRIMARY_EMAIL_PROVIDER says. The
  // failover mechanics under test are unchanged; only the starting provider moved.
  describe('Resend unavailable → Brevo must take over (transactional lane)', () => {
    it('Resend 402 (credits exhausted) -> falls back to Brevo and delivers', async () => {
      const { result, updates, calls } = await runOneItem({
        resend: { ok: false, status: 402, body: { message: 'Plan sending limit reached' } },
      })

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(1)
      expect(result.failed).toBe(0)
      expect(updates.some((u) => u.status === 'delivered')).toBe(true)
    })

    it('Resend 429 (daily quota / rate limited) -> falls back to Brevo and delivers', async () => {
      const { result, updates, calls } = await runOneItem({
        resend: { ok: false, status: 429, body: { message: 'Too many requests, daily quota exceeded' } },
      })

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(1)
      expect(updates.some((u) => u.status === 'delivered')).toBe(true)
    })

    it('Resend 500 (provider outage) -> falls back to Brevo and delivers', async () => {
      const { result, calls } = await runOneItem({
        resend: { ok: false, status: 500, body: { message: 'Internal Server Error' } },
      })

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(1)
    })

    // Ambiguous-timeout policy (split by criticality): a standard queued message must
    // NOT cross-fail-over on a timeout (the queue retries the same item instead), while
    // critical auth mail prefers delivery and does fail over.
    it('Resend timeout on a STANDARD queued message -> does NOT fall back (retried, no duplicate)', async () => {
      const { result, updates, calls } = await runOneItem({
        resend: { ok: false, status: 0, throws: timeoutError() },
      })

      expect(calls).toEqual(['resend'])
      expect(result.delivered).toBe(0)
      expect(updates.some((u) => u.status === 'delivered')).toBe(false)
    })

    it('Resend timeout on a CRITICAL queued message -> falls back to Brevo and delivers', async () => {
      const { result, calls } = await runOneItem(
        { resend: { ok: false, status: 0, throws: timeoutError() } },
        { template_key: 'auth.password_reset' }
      )

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(1)
    })

    it('ignores PRIMARY_EMAIL_PROVIDER: transactional still starts on Resend', async () => {
      process.env.PRIMARY_EMAIL_PROVIDER = 'brevo'
      const { result, calls } = await runOneItem({})

      expect(calls).toEqual(['resend'])
      expect(result.delivered).toBe(1)
    })
  })

  // Left as processing, the row would be claimed again later and mailed a second time.
  describe('A sent email whose row cannot be saved as delivered', () => {
    it.each([[1, 2], [5, 2]])('tries again once when %i save(s) fail, without a second send', async (failures, attempts) => {
      let delivered = 0
      const fake = buildFakeSupabase({
        claimedRows: [makeQueueRow()],
        onQueueUpdate: (p) => {
          if (p.status === 'delivered' && ++delivered <= failures) return 'timeout'
        },
      })
      vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue(fake)
      const probe = stubProviderFetch({})

      const result = await processEmailQueue(10)

      expect(delivered).toBe(attempts)
      expect(probe.calls).toHaveLength(1)
      expect(result.delivered).toBe(1)
    })
  })

  describe('Marketing lane: Brevo only, never Resend', () => {
    it('a broadcast row is sent on Brevo', async () => {
      const { result, calls } = await runOneItem({}, { template_key: 'marketing.weekly_digest', broadcast_id: 'b-1', priority: 10 })

      expect(calls).toEqual(['brevo'])
      expect(result.delivered).toBe(1)
    })

    it('a Brevo failure on a marketing row does NOT fall back to Resend', async () => {
      const { result, calls } = await runOneItem(
        { brevo: { ok: false, status: 500, body: { message: 'Internal Server Error' } } },
        { template_key: 'learning.weekly_recap' }
      )

      expect(calls).toEqual(['brevo'])
      expect(result.delivered).toBe(0)
    })
  })

  describe('Failover is bounded and honestly reported', () => {
    it('attempts the secondary provider exactly once, never a third send', async () => {
      const { calls } = await runOneItem({
        brevo: { ok: false, status: 500, body: { message: 'Internal Server Error' } },
        resend: { ok: false, status: 500, body: { message: 'Internal error' } },
      })

      expect(calls).toHaveLength(2)
      expect(calls.filter((c) => c === 'brevo')).toHaveLength(1)
      expect(calls.filter((c) => c === 'resend')).toHaveLength(1)
    })

    it('both providers fail -> item is not delivered and both failures are surfaced', async () => {
      const { result, updates, calls } = await runOneItem({
        resend: { ok: false, status: 402, body: { message: 'Plan sending limit reached' } },
        brevo: { ok: false, status: 500, body: { message: 'Internal error' } },
      })

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(0)
      expect(result.failed).toBe(1)
      expect(updates.some((u) => u.status === 'delivered')).toBe(false)

      // An admin looking at this row must be able to tell that BOTH providers were
      // tried and why each one refused, not just the primary's error.
      const failureUpdate = updates.find((u) => u.status === 'retrying' || u.status === 'dead_letter')
      expect(failureUpdate).toBeDefined()
      const message = String(failureUpdate?.error_message ?? '').toLowerCase()
      expect(message).toContain('brevo')
      expect(message).toContain('resend')
    })

    it('a healthy primary is never double-sent, no failover on success', async () => {
      const { result, calls } = await runOneItem({})

      expect(calls).toEqual(['resend'])
      expect(result.delivered).toBe(1)
    })

    // Regression: Brevo's real out-of-credit response is HTTP 400 with body
    // `{"code":"not_enough_credits"}` and NO `message`. The processor must classify
    // the failure on `providerCode`; classifying on `error` read the 400 as a
    // PERMANENT bad request and dead-lettered mail that should be retried once
    // credits refresh. Brevo is now the fallback, so it is the second attempt here.
    it('Resend transient outage + Brevo 400 not_enough_credits (no message) -> retried, NOT dead-lettered', async () => {
      const { result, updates, calls } = await runOneItem({
        resend: { ok: false, status: 500, body: { message: 'Internal error' } },
        brevo: { ok: false, status: 400, body: { code: 'not_enough_credits' } },
      })

      expect(calls).toEqual(['resend', 'brevo'])
      expect(result.delivered).toBe(0)
      expect(result.failed).toBe(1)

      // Attempt 1 of 3, so a transient dual failure lands in 'retrying', never 'dead_letter'.
      expect(updates.some((u) => u.status === 'retrying')).toBe(true)
      expect(updates.some((u) => u.status === 'dead_letter')).toBe(false)
    })
  })

  describe('an address the provider calls invalid', () => {
    it.each([
      ['Resend', 'Invalid `to` field. The email address needs to follow the `email@example.com` format.'],
      ['Brevo wording', 'email is not valid in to'],
    ])('is never emailed again (%s)', async (_label, message) => {
      const { updates, suppressed } = await runOneItem(
        { resend: { ok: false, status: 422, body: { name: 'validation_error', message } } },
        { to_email: 'Learner@gmial' }
      )
      expect(updates.some((u) => u.status === 'dead_letter')).toBe(true)
      expect(updates.at(-1)).toMatchObject({ status: 'suppressed', skipped_reason: 'invalid_address' })
      expect(suppressed).toEqual([expect.objectContaining({ email: 'learner@gmial', reason: 'invalid_address' })])
    })

    it.each([
      [422, 'Invalid `from` field. The email address needs to follow the `email@example.com` format.'],
      [422, 'Invalid `reply_to` field.'],
      [403, 'The prodily.app domain is not verified.'],
      [401, 'API key is invalid'],
      [400, 'sender is not valid'],
      [429, 'You have reached your daily email sending quota.'],
    ])('does not block a learner for our own problem: %s %s', async (status, message) => {
      const { suppressed } = await runOneItem({
        resend: { ok: false, status, body: { name: 'validation_error', message } },
        brevo: { ok: false, status: 500, body: { message: 'down' } },
      })
      expect(suppressed).toEqual([])
    })
  })
})

// ─── Primary-provider resolution parity (audit B3) ────────────────────────────

describe('Primary provider resolution — lib/email.ts vs lib/notifications/providers', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
    delete process.env.PRIMARY_EMAIL_PROVIDER // the case under test: unset
    process.env.BREVO_API_KEY = 'brevo_test_key'
    process.env.RESEND_API_KEY = 'resend_test_key'
    process.env.BREVO_SIMULATE = 'false'
    process.env.RESEND_SIMULATE = 'false'
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.unstubAllGlobals()
  })

  it('both stacks pick the SAME primary when PRIMARY_EMAIL_PROVIDER is unset', async () => {
    // Queue/provider stack: read the resolved provider directly.
    const registryPrimary = getActiveEmailProvider(globalProviderRegistry).name

    // Auth/direct stack: `lib/email.ts` resolves its primary inline, so observe it
    // behaviorally — whichever host it contacts first IS its primary.
    const probe = stubProviderFetch({})
    await sendEmail({ to: 'learner@example.com', subject: 's', html: '<p>h</p>', text: 't' })
    const directPrimary = probe.calls[0]

    expect(directPrimary).toBeDefined()
    // Today these disagree: lib/email.ts:81 prefers Resend when a key is present,
    // while providers/index.ts:49 prefers Brevo. Auth mail and queued mail can leave
    // via different providers — different sender identity, DKIM alignment and webhooks.
    expect(directPrimary).toBe(registryPrimary)
  })
})
