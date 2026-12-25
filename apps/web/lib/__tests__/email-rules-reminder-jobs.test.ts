import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// The daily reminder and weekly recap under the per-learner email rules: delivery time,
// the email limit, and the two same-day rules. The limit itself is the real one.

const state = vi.hoisted(() => ({ off: new Set<string>(), after: [] as Array<() => unknown> }))

vi.mock('next/server', () => {
  class MockNextResponse extends Response {
    static json(data: unknown, init?: ResponseInit) {
      return new MockNextResponse(JSON.stringify(data), init)
    }
  }
  return { NextRequest: Request, NextResponse: MockNextResponse, after: (cb: () => unknown) => state.after.push(cb) }
})
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: {
    isAutomationEnabled: vi.fn(async (key: string) => !state.off.has(key)),
    isGlobalPauseActive: vi.fn(async () => false),
    // Monday 03:00 UTC, the default.
    getDigestSchedules: vi.fn(async () => ({
      dailyReminder: { enabled: true, hourUtc: 3 },
      weeklyRecap: { enabled: true, dayOfWeek: 1, hourUtc: 3 },
    })),
    recordDigestRun: vi.fn(async () => undefined),
  },
}))
vi.mock('@/lib/notifications/preferences/defaults', () => ({
  getBatchUserNotificationPreferences: vi.fn(async () => new Map()),
}))
vi.mock('@/lib/notifications/queue/processor', () => ({
  enqueueNotificationItem: vi.fn(async () => ({ success: true })),
}))
vi.mock('@/lib/flashcards-due-counts', () => ({
  getDueCardsCounts: vi.fn(async (_s: unknown, ids: readonly string[]) => new Map(ids.map((id) => [id, 4]))),
}))
vi.mock('@/lib/monitoring/cron-heartbeat', () => ({
  withCronHeartbeat: (_job: string, run: () => Promise<Response>) => run(),
}))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn(async () => null) }))
vi.mock('@/lib/growth/proof-state-db', () => ({ loadProofStates: vi.fn(async () => new Map()) }))
vi.mock('@/lib/referral/referral-service', () => ({ resolveReferralRewardXp: vi.fn(async () => 100) }))

import * as supabaseModule from '@/lib/supabase'
import { enqueueNotificationItem } from '@/lib/notifications/queue/processor'
import { endOfLocalDay } from '../notifications/reminder-cadence'
import { POST as daily } from '../../app/api/cron/daily-reminder/route'
import { POST as weekly } from '../../app/api/cron/weekly-recap/route'

type Row = Record<string, unknown>

function database(learner: Row, emails: Row[] | 'unreadable') {
  vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue({
    from: (table: string) => {
      const data: Row[] =
        table === 'users' ? [learner]
        : table === 'email_queue' && emails !== 'unreadable' ? emails
        : table === 'xp_events' ? [{ user_id: 'u-1', xp_amount: 10, created_at: new Date().toISOString() }]
        : []
      const error = table === 'email_queue' && emails === 'unreadable' ? { message: 'down' } : null
      const result = { data: error ? null : data, error }
      const builder: Record<string, unknown> = {}
      for (const method of ['select', 'not', 'in', 'eq', 'gte', 'gt', 'order', 'range']) builder[method] = () => builder
      builder.limit = async () => result
      builder.maybeSingle = async () => ({ data: null, error: null })
      builder.upsert = async () => ({ error: null })
      builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve)
      return builder
    },
  } as never)
}

/** Untouched settings: both timezone columns still hold the 'UTC' default. */
function learner(extra: Row = {}): Row {
  return {
    id: 'u-1',
    email: 'a@example.com',
    name: 'A',
    created_at: '2026-01-01T00:00:00Z',
    current_streak: 1,
    longest_streak: 9,
    streak_freezes_available: 0,
    last_streak_date: '2026-12-22',
    timezone: 'UTC',
    ...extra,
  }
}

function delivered(at: string, id = at): Row {
  return { id, user_id: 'u-1', template_key: 'achievement.badge_earned', priority: 12, broadcast_id: null, status: 'delivered', delivered_at: at, idempotency_key: null }
}

async function run(route: typeof daily, iso: string, row: Row = learner(), emails: Row[] | 'unreadable' = []) {
  vi.setSystemTime(new Date(iso))
  vi.mocked(enqueueNotificationItem).mockClear()
  database(row, emails)
  const request = new Request('http://localhost/api/cron/job', { method: 'POST', headers: { Authorization: 'Bearer secret' } })
  return (await route(request)).json()
}
const sent = () => vi.mocked(enqueueNotificationItem).mock.calls.map((call) => call[0])

/** 2026-12-23 is a Wednesday; 03:30 UTC is 9:00 AM in India. */
const WED_9_IST = '2026-12-23T03:30:00Z'
/** Monday, recap day, 9:00 AM in India. */
const MON_9_IST = '2026-12-21T03:30:00Z'

beforeEach(() => {
  process.env.CRON_SECRET = 'secret'
  state.off.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

describe('daily reminder delivery time', () => {
  it('reaches an untouched learner at 9 AM India time and expires at their midnight', async () => {
    await run(daily, '2026-12-23T02:30:00Z')
    expect(sent()).toHaveLength(0)
    await run(daily, WED_9_IST)
    expect(sent()[0].idempotencyKey).toBe('daily-reminder-u-1-2026-12-23')
    expect(sent()[0].expiresAt?.toISOString()).toBe('2026-12-23T18:30:00.000Z')
  })

  it('uses a saved timezone', async () => {
    const newYork = learner({ timezone: 'America/New_York' })
    await run(daily, WED_9_IST, newYork)
    expect(sent()).toHaveLength(0)
    await run(daily, '2026-12-23T14:30:00Z', newYork)
    expect(sent()[0].expiresAt?.toISOString()).toBe('2026-12-24T05:00:00.000Z')
  })

  it('ends a day correctly when the clocks change', () => {
    expect(endOfLocalDay('America/New_York', new Date('2026-11-01T12:00:00Z')).toISOString()).toBe('2026-11-02T05:00:00.000Z')
  })
})

describe('email limit', () => {
  it('leaves a capped learner out of the reminder without calling enqueue', async () => {
    const body = await run(daily, WED_9_IST, learner(), [delivered('2026-12-23T02:00:00Z')])
    expect(sent()).toHaveLength(0)
    expect(body.remindersSkippedFrequencyCapped).toBe(1)
  })

  it('leaves a learner with 3 emails this week out of the recap', async () => {
    const week = ['2026-12-16', '2026-12-17', '2026-12-18'].map((day) => delivered(`${day}T05:00:00Z`))
    const body = await run(weekly, MON_9_IST, learner({ last_streak_date: '2026-12-20' }), week)
    expect(sent()).toHaveLength(0)
    expect(body.recapsSkippedFrequencyCapped).toBe(1)
  })

  it('sends the recap with the history it read', async () => {
    await run(weekly, MON_9_IST, learner({ last_streak_date: '2026-12-20' }))
    expect(sent()[0].preloadedHistory?.emails).toEqual([])
  })

  it.each([['daily', daily, WED_9_IST], ['weekly', weekly, MON_9_IST]] as const)(
    '%s sends nothing when the history cannot be read',
    async (_name, route, iso) => {
      const body = await run(route, iso, learner(), 'unreadable')
      expect(sent()).toHaveLength(0)
      expect(body.skippedPages).toBe(1)
    }
  )
})

describe('streak email evening', () => {
  const atRisk = () => learner({ current_streak: 3 })

  it('drops the morning reminder while the streak email is on', async () => {
    const body = await run(daily, WED_9_IST, atRisk())
    expect(sent()).toHaveLength(0)
    expect(body.remindersSkippedStreakEmail).toBe(1)
  })

  it('keeps it while the streak email is off', async () => {
    state.off.add('lifecycle.streak_at_risk')
    await run(daily, WED_9_IST, atRisk())
    expect(sent()).toHaveLength(1)
  })

  it.each([
    ['a freeze available', { streak_freezes_available: 1 }],
    ['a streak under 3', { current_streak: 2 }],
    ['a last study two days ago', { last_streak_date: '2026-12-21' }],
  ])('keeps it for %s', async (_case, extra) => {
    await run(daily, WED_9_IST, learner({ current_streak: 3, ...extra }))
    expect(sent()).toHaveLength(1)
  })

  it('drops it when tonight brings the freeze email, and keeps it while that one is off', async () => {
    const frozen = () => learner({ current_streak: 3, streak_freezes_available: 1, last_streak_date: '2026-12-21' })
    await run(daily, WED_9_IST, frozen())
    expect(sent()).toHaveLength(0)

    state.off.add('lifecycle.freeze_used')
    await run(daily, WED_9_IST, frozen())
    expect(sent()).toHaveLength(1)
  })
})

describe('recap day', () => {
  const active = () => learner({ last_streak_date: '2026-12-20' })

  it('gives an active learner no reminder', async () => {
    const body = await run(daily, MON_9_IST, active())
    expect(sent()).toHaveLength(0)
    expect(body.remindersSkippedRecapDay).toBe(1)
  })

  it('leaves room in the week for the recap, which does not count against itself', async () => {
    const recap = { ...delivered('2026-12-21T03:30:00Z'), template_key: 'learning.weekly_recap', priority: 16 }
    const thursday = '2026-12-24T03:30:00Z'
    const active = learner({ last_streak_date: '2026-12-23' })
    await run(daily, thursday, active, [recap, delivered('2026-12-22T03:30:00Z')])
    expect(sent()).toHaveLength(1)
    await run(daily, thursday, active, [delivered('2026-12-22T03:30:00Z'), delivered('2026-12-23T03:30:00Z')])
    expect(sent()).toHaveLength(0)
    state.off.add('learning.weekly_recap')
    await run(daily, thursday, active, [delivered('2026-12-22T03:30:00Z'), delivered('2026-12-23T03:30:00Z')])
    expect(sent()).toHaveLength(1)
  })

  it('keeps the reminder while the recap is off', async () => {
    state.off.add('learning.weekly_recap')
    await run(daily, MON_9_IST, active())
    expect(sent()).toHaveLength(1)
  })

  it('keeps the reminder for a learner quiet for 7 days', async () => {
    await run(daily, MON_9_IST, learner({ last_streak_date: '2026-12-14' }))
    expect(sent()).toHaveLength(1)
  })

  it('goes by the local day the recap arrives: Sunday evening in New York', async () => {
    const newYork = { timezone: 'America/New_York', last_streak_date: '2026-12-19' }
    await run(daily, '2026-12-20T14:30:00Z', learner(newYork))
    expect(sent()).toHaveLength(0)
    await run(daily, '2026-12-21T14:30:00Z', learner(newYork))
    expect(sent()).toHaveLength(1)
  })
})
