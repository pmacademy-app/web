import { describe, it, expect, vi, beforeEach } from 'vitest'

// The lifecycle run's new rules: day 7/14/30 first lesson emails, the evening streak at risk
// email, the per-learner limit, the run cursor and deadline, and what a dry run counts.

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(),
  runNudges: vi.fn(),
  summary: vi.fn(),
  heartbeat: vi.fn(),
  history: vi.fn(),
  capped: vi.fn(),
  off: new Set<string>(),
}))

vi.mock('@/lib/notifications/frequency-cap', () => ({
  loadFrequencyHistory: mocks.history,
  isFrequencyCapped: (history: { userId: string }) => mocks.capped(history.userId),
}))
vi.mock('@/lib/notifications/queue/processor', () => ({ enqueueNotificationItem: mocks.enqueue }))
vi.mock('@/lib/growth/proof-nudges-run', () => ({ runProofNudgesForPage: mocks.runNudges }))
vi.mock('@/lib/growth/proof-state-db', () => ({ loadProofStates: vi.fn(async () => new Map()) }))
vi.mock('@/lib/growth/owner-summary', () => ({ sendOwnerSummary: mocks.summary }))
vi.mock('@/lib/monitoring/cron-heartbeat', () => ({ withCronHeartbeat: mocks.heartbeat }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn() }))
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: {
    isGlobalPauseActive: vi.fn(async () => false),
    isAutomationEnabled: vi.fn(async (key: string) => !mocks.off.has(key)),
  },
}))

import { isWeeklyEmail } from '@/lib/growth/weekly-emails'
import { LIFECYCLE_SEQUENCE_KEYS } from '@/lib/notifications/lifecycle/segments'
import * as supabaseModule from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'
import { runLifecycle } from '@/lib/growth/lifecycle-run'
import { POST } from '../../app/api/cron/lifecycle/route'

/** 20:30 in India on 25 December. */
const EVENING = new Date('2026-12-25T15:00:00Z')
/** 10:30 in India on 25 December. */
const MORNING = new Date('2026-12-25T05:00:00Z')

const user = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  email: `${id}@example.com`,
  name: id,
  created_at: '2026-01-01T00:00:00Z',
  current_streak: 0,
  longest_streak: 0,
  streak_freezes_available: 0,
  last_streak_date: null,
  timezone: 'UTC',
  ...over,
})
const signedUp = (id: string, daysAgo: number) =>
  user(id, { created_at: new Date(MORNING.getTime() - daysAgo * 86_400_000).toISOString() })
const streaker = (id: string, over: Record<string, unknown> = {}) =>
  user(id, { current_streak: 4, longest_streak: 4, last_streak_date: '2026-12-24', ...over })

let fake: SupabaseFake
function seed(users: Array<Record<string, unknown>>, extra: Record<string, Array<Record<string, unknown>>> = {}) {
  fake = new SupabaseFake()
  for (const table of ['user_lesson_progress', 'user_notification_preferences', 'email_queue', 'email_suppressions', 'xp_events', 'system_settings', 'notification_events']) {
    fake.seed(table, extra[table] ?? [])
  }
  fake.seed('users', users)
  vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue(fake as never)
}

const run = (now: Date, over: { dryRun?: boolean; force?: boolean; deadlineMs?: number } = {}) =>
  runLifecycle({ source: 'cron', dryRun: false, force: false, now, ...over })
const sent = () => mocks.enqueue.mock.calls.map((c) => [c[0].userId, c[0].templateKey])
const nudged = () => (mocks.runNudges.mock.calls[0]?.[1] as Array<{ id: string }> | undefined)?.map((c) => c.id) ?? []
const cursor = async () =>
  (await fake.from('system_settings').select('value').eq('key', 'cron_cursor:lifecycle').maybeSingle()).data as
    | { value: { lastSeenId: string | null } }
    | null

beforeEach(() => {
  mocks.off.clear()
  mocks.enqueue.mockReset().mockResolvedValue({ success: true })
  mocks.runNudges.mockReset().mockResolvedValue({ sent: { 'nudge.portfolio_ready': 0, 'nudge.fellow_eligible': 0 }, heldOut: 0, skipped: false, failed: 0 })
  mocks.capped.mockReset().mockReturnValue(false)
  mocks.history.mockReset().mockImplementation(async (_s, ids: string[]) => new Map(ids.map((id) => [id, { userId: id, emails: [] }])))
  mocks.summary.mockReset().mockResolvedValue({ status: 'sent' })
  mocks.heartbeat.mockReset().mockImplementation((_job: string, work: () => Promise<Response>) => work())
})

describe('first lesson emails at day 7, 14 and 30', () => {
  it('sends the one whose 7 day window the signup age is in, and nothing outside', async () => {
    // The 37 day old account is also quiet enough for the weekly emails.
    for (const key of LIFECYCLE_SEQUENCE_KEYS.filter(isWeeklyEmail)) mocks.off.add(key)
    seed([6.5, 7, 13.9, 14, 20.9, 25, 30, 36.9, 37, 200].map((d, i) => signedUp(`u-${i}`, d)))

    await run(MORNING)

    expect(sent()).toEqual([
      ['u-1', 'lifecycle.d7_never_started'],
      ['u-2', 'lifecycle.d7_never_started'],
      ['u-3', 'lifecycle.d14_never_started'],
      ['u-4', 'lifecycle.d14_never_started'],
      ['u-6', 'lifecycle.d30_never_started'],
      ['u-7', 'lifecycle.d30_never_started'],
    ])
    expect(mocks.enqueue.mock.calls[0][0].idempotencyKey).toBe('lifecycle.d7_never_started-u-1')
  })

  it('does not read lesson progress when nobody can be emailed now', async () => {
    // 05:00 UTC is outside both send windows for a learner in UTC.
    seed([signedUp('u-1', 8)])
    const from = vi.spyOn(fake, 'from')

    await runLifecycle({ source: 'cron', dryRun: false, force: false, now: new Date('2026-12-25T00:30:00Z') })

    expect(from.mock.calls.map(([table]) => table)).toContain('users')
    expect(from.mock.calls.map(([table]) => table)).not.toContain('user_lesson_progress')
  })

  it('leaves out a learner who opened a lesson, and one who already got it', async () => {
    seed([signedUp('u-1', 8), signedUp('u-2', 8)], {
      user_lesson_progress: [{ user_id: 'u-1', lesson_id: 'l', status: 'in_progress' }],
      email_queue: [{ idempotency_key: 'lifecycle.d7_never_started-u-2' }],
    })

    const result = await run(MORNING)

    expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(result.skippedAlreadyQueued).toBe(1)
    expect(nudged()).toEqual(['u-1'])
  })

  it('a switched-off key sends nothing but is counted by a dry run', async () => {
    mocks.off.add('lifecycle.d7_never_started')
    seed([signedUp('u-1', 8)])

    expect((await run(MORNING)).lifecycleQueued).toBe(0)
    expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(nudged()).toEqual(['u-1'])

    const dry = await run(MORNING, { dryRun: true })
    expect(dry.lifecycleQueued).toBe(0)
    expect(dry.queuedBySequence['lifecycle.d7_never_started']).toBe(1)
    expect(dry.switchedOff).toContain('lifecycle.d7_never_started')
  })
})

describe('streak broken', () => {
  const quiet = (id: string, lastStudied: string) => user(id, { longest_streak: 5, last_streak_date: lastStudied })

  it('waits for room in the week, and goes once per lapse', async () => {
    seed([quiet('day-2', '2026-12-23'), quiet('day-3', '2026-12-22'), quiet('day-9', '2026-12-16'), quiet('day-10', '2026-12-15'), quiet('had-it', '2026-12-20')], {
      // Sent on its third quiet day by the version that only looked at that day.
      email_queue: [{ idempotency_key: 'lifecycle.streak_broken-had-it-2026-12-23' }],
    })
    await run(MORNING)
    expect(mocks.enqueue.mock.calls.map((c) => c[0].idempotencyKey)).toEqual([
      'lifecycle.streak_broken-day-3-2026-12-25',
      'lifecycle.streak_broken-day-9-2026-12-19',
    ])
  })
})

describe('streak at risk', () => {
  it('goes at 8 PM local, keyed per date, expiring at local midnight', async () => {
    seed([streaker('u-1')])

    await run(EVENING)

    expect(mocks.enqueue.mock.calls[0][0]).toMatchObject({
      templateKey: 'lifecycle.streak_at_risk',
      idempotencyKey: 'lifecycle.streak_at_risk-u-1-2026-12-25',
      templateVariables: { currentStreak: 4 },
      // Midnight in India.
      expiresAt: new Date('2026-12-25T18:30:00Z'),
    })
  })

  it.each([
    ['7 PM', new Date('2026-12-25T14:00:00Z'), {}],
    ['10 PM', new Date('2026-12-25T16:30:00Z'), {}],
    ['a streak of 2', EVENING, { current_streak: 2 }],
    ['studied today', EVENING, { last_streak_date: '2026-12-25' }],
    ['a freeze left', EVENING, { streak_freezes_available: 1 }],
  ])('does not go with %s', async (_why, now, over) => {
    seed([streaker('u-1', over)])
    await run(now)
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('does not go when XP was earned since local midnight', async () => {
    seed([streaker('u-1'), streaker('u-2')], {
      // 00:30 and 23:30 India time, either side of midnight.
      xp_events: [
        { id: 'a', user_id: 'u-1', created_at: '2026-12-24T19:00:00Z' },
        { id: 'b', user_id: 'u-2', created_at: '2026-12-24T18:00:00Z' },
      ],
    })
    await run(EVENING)
    expect(sent()).toEqual([['u-2', 'lifecycle.streak_at_risk']])
  })
})

describe('per-learner limit', () => {
  it('drops a capped learner before anything is written: no email, no nudge, in a dry run too', async () => {
    mocks.capped.mockImplementation((id: string) => id === 'u-1')
    seed([signedUp('u-1', 8), signedUp('u-2', 8)])

    const result = await run(MORNING)

    expect(sent()).toEqual([['u-2', 'lifecycle.d7_never_started']])
    expect(nudged()).toEqual([])
    expect(result.skippedFrequencyCapped).toBe(1)
    expect((await run(MORNING, { dryRun: true })).lifecycleQueued).toBe(1)
  })

  it('skips the page when the email history cannot be read', async () => {
    mocks.history.mockRejectedValue(new Error('down'))
    seed([signedUp('u-1', 8)])

    const result = await run(MORNING)

    expect(result.pagesSkipped).toBe(1)
    expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(mocks.runNudges).not.toHaveBeenCalled()
  })

  it.each(['frequency_capped', 'check_failed', 'insert_failed'])('a refused email (%s) does not fall through to a nudge', async (refusal) => {
    mocks.enqueue.mockResolvedValue({ success: false, refusal })
    seed([signedUp('u-1', 8)])
    await run(MORNING)
    expect(nudged()).toEqual([])
  })

  it('does not queue for a suppressed address', async () => {
    seed([signedUp('u-1', 8)], { email_suppressions: [{ email: 'u-1@example.com' }] })
    const result = await run(MORNING)
    expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(result.skippedUnreachable).toBe(1)
  })
})

describe('run cursor and deadline', () => {
  it('a run out of time keeps its place; a finished run clears it', async () => {
    seed([signedUp('u-1', 8), signedUp('u-2', 8)], {
      system_settings: [{ key: 'cron_cursor:lifecycle', value: { lastSeenId: 'u-1' } }],
    })

    const late = await run(MORNING, { deadlineMs: 0 })
    expect(late.complete).toBe(false)
    expect((await cursor())?.value.lastSeenId).toBe('u-1')

    const next = await run(MORNING)
    expect(next.complete).toBe(true)
    expect(sent()).toEqual([['u-2', 'lifecycle.d7_never_started']])
    expect((await cursor())?.value.lastSeenId).toBeNull()
  })

  it('a dry run counts from the top and leaves the cursor alone', async () => {
    seed([signedUp('u-1', 8), signedUp('u-2', 8)], {
      system_settings: [{ key: 'cron_cursor:lifecycle', value: { lastSeenId: 'u-1' } }],
    })
    expect((await run(MORNING, { dryRun: true })).lifecycleQueued).toBe(2)
    expect((await cursor())?.value.lastSeenId).toBe('u-1')
  })
})

describe('cron route', () => {
  const call = (query = '') => {
    process.env.CRON_SECRET = 'test-cron-secret'
    seed([])
    return POST(new Request(`http://localhost/api/cron/lifecycle${query}`, { method: 'POST', headers: { Authorization: 'Bearer test-cron-secret' } }))
  }

  it('sends the owner summary with the shared deadline and survives its failure', async () => {
    mocks.summary.mockRejectedValue(new Error('down'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const body = await (await call()).json()

    expect(mocks.summary).toHaveBeenCalledWith({ now: expect.any(Date), deadlineMs: expect.any(Number) })
    expect(body).toMatchObject({ success: true, ownerSummary: 'failed', complete: true })
    expect(mocks.heartbeat).toHaveBeenCalled()
  })

  it('a dry run sends no summary and writes no heartbeat', async () => {
    await call('?dryRun=true')
    expect(mocks.summary).not.toHaveBeenCalled()
    expect(mocks.heartbeat).not.toHaveBeenCalled()
  })
})
