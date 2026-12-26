import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// The ten weekly emails to quiet learners: which one, how often, and the pace links.

const mocks = vi.hoisted(() => ({ enqueue: vi.fn(), posts: vi.fn(), log: vi.fn(), off: new Set<string>() }))

vi.mock('@/lib/notifications/frequency-cap', () => ({
  loadFrequencyHistory: vi.fn(async () => new Map()),
  isFrequencyCapped: () => false,
}))
vi.mock('@/lib/notifications/queue/processor', () => ({ enqueueNotificationItem: mocks.enqueue }))
vi.mock('@/lib/growth/proof-nudges-run', () => ({
  runProofNudgesForPage: vi.fn(async () => ({ sent: { 'nudge.portfolio_ready': 0, 'nudge.fellow_eligible': 0 }, heldOut: 0, failed: 0 })),
}))
vi.mock('@/lib/growth/proof-state-db', () => ({ loadProofStates: vi.fn(async () => new Map()) }))
vi.mock('@/lib/notifications/in-app/service', () => ({ createInAppNotification: vi.fn() }))
vi.mock('@/lib/blog', async (original) => ({
  ...(await original<typeof import('@/lib/blog')>()),
  fetchBlogPosts: mocks.posts,
}))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: mocks.log }))
vi.mock('@/lib/notifications/automations/service', async (original) => ({
  ...(await original<typeof import('@/lib/notifications/automations/service')>()),
  EmailAutomationsService: {
    isGlobalPauseActive: vi.fn(async () => false),
    isAutomationEnabled: vi.fn(async (key: string) => !mocks.off.has(key)),
  },
}))

import { NextRequest } from 'next/server'
import { GET, POST } from '@/app/api/email/pace/route'
import { renderEmailTemplate } from '@/emails'
import { digestWeekday } from '@/lib/growth/follow-ups'
import { runLifecycle } from '@/lib/growth/lifecycle-run'
import { WEEKLY_EMAIL_KEYS, minDaysBetween, pickWeekly, standsAlone, stripMarkdown } from '@/lib/growth/weekly-emails'
import { AUTOMATION_METADATA, DEFAULT_AUTOMATION_TOGGLES } from '@/lib/notifications/automations/service'
import { regularPriority } from '@/lib/notifications/email-lanes'
import * as supabaseModule from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'

/** Friday 25 December 2026 (ISO week 52) in India; the learner's weekly day is Friday. */
const NOW = new Date('2026-12-25T05:00:00Z')
const ID = Array.from({ length: 50 }, (_, i) => `u-${i}`).find((id) => digestWeekday(id) === 5)!
const WEEK = 7 * 86_400_000

let fake: SupabaseFake
function seed(tables: Record<string, Array<Record<string, unknown>>> = {}) {
  fake = new SupabaseFake()
  fake.seed('users', [
    { id: ID, email: 'a@example.com', name: 'Asha', created_at: '2026-01-01T00:00:00Z', last_streak_date: '2026-10-01', timezone: 'UTC' },
    { id: 'other', email: 'o@example.com', username: 'ravi', is_portfolio_public: true, created_at: '2026-12-24T23:00:00Z', timezone: 'UTC' },
  ])
  for (const [table, rows] of Object.entries(tables)) fake.seed(table, rows)
  vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue(fake as never)
  return fake
}
const run = (now = NOW) => runLifecycle({ source: 'cron', dryRun: false, force: false, now })
const sent = () => mocks.enqueue.mock.calls.map((c) => c[0]).filter((e) => e.userId === ID)
const state = () => fake.getTableRows('email_rotation')[0]
const missing = Object.assign(new Error('relation does not exist'), { code: 'PGRST205' })
const work = { user_id: 'other', module_slug: 'discovery', status: 'reviewed', submitted_at: '2026-12-01T00:00:00Z', is_public: true }

beforeEach(() => {
  mocks.off.clear()
  mocks.log.mockReset()
  mocks.enqueue.mockReset().mockResolvedValue({ success: true, queueId: 'q-new' })
  mocks.posts.mockReset().mockResolvedValue([{ slug: 'new', title: 'New', description: 'd', publishAt: '2026-12-24T00:00:00Z' }])
})
afterEach(() => vi.restoreAllMocks())

describe('the rules', () => {
  const all = async () => 'yes'

  it('has all ten alike: a switch that starts off, and the same priority', () => {
    expect(WEEKLY_EMAIL_KEYS).toHaveLength(10)
    for (const key of WEEKLY_EMAIL_KEYS) {
      expect(AUTOMATION_METADATA.map((meta) => meta.key)).toContain(key)
      expect(DEFAULT_AUTOMATION_TOGGLES[key]).toBe(false)
      expect(regularPriority(key)).toBe(18)
    }
  })

  it('goes through all ten before any comes twice, then starts a new round', async () => {
    let memory = { had: [] as string[], round: 0 }
    const keys: string[] = []
    for (let i = 0; i < 11; i++) {
      const picked = (await pickWeekly(ID, memory, 0, WEEKLY_EMAIL_KEYS, all))!
      keys.push(picked.key)
      memory = picked
    }
    expect(new Set(keys.slice(0, 10)).size).toBe(10)
    expect(keys[10]).toBe(keys[0])
    expect(memory).toMatchObject({ round: 1, had: [keys[0]] })
  })

  it('starts a new round when everything that fits was had, and gives nothing when nothing fits', async () => {
    const [a, b] = WEEKLY_EMAIL_KEYS
    const onlyA = async (key: string) => (key === a ? 'yes' : null)
    expect(await pickWeekly(ID, { had: [a], round: 2 }, 0, [a, b], onlyA)).toMatchObject({ key: a, round: 3, had: [a] })
    expect(await pickWeekly(ID, { had: [], round: 0 }, 0, [a, b], async () => null)).toBeNull()
  })

  it('slows down for fewer or 10 unanswered, and stops', () => {
    expect([minDaysBetween('weekly', 9), minDaysBetween('weekly', 10), minDaysBetween('fewer', 0), minDaysBetween('stopped', 0)]).toEqual([0, 21, 21, null])
  })

  it('strips markdown and skips questions that need the lesson', () => {
    expect(stripMarkdown('**What** is a `North Star` [metric](/x)?')).toBe('What is a North Star metric?')
    expect(standsAlone('How would you size a market?')).toBe(true)
    for (const q of ['According to this lesson, what?', 'Which of the above?', 'Design for [a user].', 'Is this product good?']) {
      expect(standsAlone(q), q).toBe(false)
    }
  })
})

describe('the run', () => {
  it('sends each of the ten once over ten weeks, each rendering with its content', async () => {
    seed({
      capstone_submissions: [work],
      user_lesson_progress: [{ user_id: ID, lesson_id: 'none', status: 'in_progress' }],
    })
    const { getLessonIdsForModule } = await import('@/lib/curriculum-registry')
    fake.seed('user_lesson_progress', [{ user_id: ID, lesson_id: getLessonIdsForModule('foundations')[0], status: 'completed', quiz_attempts: 0 }])
    mocks.off.add('lifecycle.d60_quiet')
    for (let week = 0; week < 10; week++) {
      const now = new Date(NOW.getTime() + week * WEEK)
      // A new post each week, and no unanswered limit on the way.
      mocks.posts.mockResolvedValue([{ slug: 'new', title: 'New', description: 'd', publishAt: new Date(now.getTime() - 86_400_000).toISOString() }])
      if (week) state().unanswered = 0
      // "What is new" only fits for 60 days.
      await run(now)
    }
    const keys = sent().map((e) => e.templateKey)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.length).toBeGreaterThanOrEqual(9)
    for (const item of sent()) {
      const out = await renderEmailTemplate(item.templateKey, { ...item.templateVariables, unsubscribeToken: 'tok' })
      expect(out.subject, item.templateKey).not.toBe('')
      expect(out.text, item.templateKey).not.toMatch(/undefined|\bnull\b|NaN|\u2014|\*\*/)
      if (item.templateKey === 'lifecycle.weekly_finished_work') {
        expect(out.html).toContain('/p/ravi/capstones/discovery')
        expect(out.text).not.toMatch(/ravi/i)
      }
    }
  })

  it('an hour later does not send the next kind, under the same key as the old digest', async () => {
    seed()
    await run()
    const [first] = sent()
    expect(first.idempotencyKey).toBe(`lifecycle.weekly_digest-${ID}-2026-W52`)
    expect(state()).toMatchObject({ had: [first.templateKey], unanswered: 1, last_queue_id: 'q-new' })
    fake.seed('email_queue', [{ idempotency_key: first.idempotencyKey, status: 'pending', priority: 18 }])
    await run(new Date(NOW.getTime() + 3_600_000))
    expect(sent()).toHaveLength(1)
  })

  it('without the table sends on, saves nothing, never asks about writing, and changes kind by week', async () => {
    seed().forceError('email_rotation', missing)
    for (let week = 0; week < 3; week++) {
      const now = new Date(NOW.getTime() + week * WEEK)
      mocks.posts.mockResolvedValue([{ slug: 'new', title: 'New', description: 'd', publishAt: new Date(now.getTime() - 86_400_000).toISOString() }])
      await run(now)
    }
    const keys = sent().map((e) => e.templateKey)
    expect(new Set(keys).size).toBe(3)
    expect(keys).not.toContain('lifecycle.weekly_keep_writing')
    expect(mocks.log).not.toHaveBeenCalled()
  })

  it('sends nothing to a stopped learner, or when the choice cannot be read', async () => {
    seed({ email_rotation: [{ user_id: ID, had: [], round: 0, unanswered: 0, pace: 'stopped' }] })
    await run()
    fake.forceError('email_rotation', new Error('down'))
    await run()
    expect(sent()).toEqual([])
  })

  it('a visit to the last one resets the count', async () => {
    seed({
      email_rotation: [{ user_id: ID, had: [], round: 0, unanswered: 12, pace: 'weekly', last_queue_id: 'q1', last_sent_at: '2026-12-18T05:00:00Z' }],
      email_visits: [{ email_queue_id: 'q1' }],
    })
    await run()
    expect(state().unanswered).toBe(1)
  })
})

describe('pace links', () => {
  const url = (query: string) => `https://prodily.app/api/email/pace?${query}`
  const prefs = { user_notification_preferences: [{ user_id: ID, unsubscribe_token: 'tok' }] }
  const post = (query: string) => POST(new NextRequest(url(query), { method: 'POST' }))

  it('GET shows a button and writes nothing; POST saves and keeps the rotation', async () => {
    seed({ ...prefs, email_rotation: [{ user_id: ID, had: ['lifecycle.weekly_digest'], unanswered: 4, pace: 'weekly' }] })
    const shown = await (await GET(new NextRequest(url('token=tok&pace=fewer')))).text()
    expect(shown).toContain('action="/api/email/pace?pace=fewer&token=tok"')
    expect(state().pace).toBe('weekly')
    const saved = await post('pace=fewer&token=tok')
    expect(saved.status).toBe(200)
    expect(await saved.text()).toContain('Your other emails are not changed.')
    expect(state()).toMatchObject({ pace: 'fewer', unanswered: 0, had: ['lifecycle.weekly_digest'] })
  })

  it.each([
    ['token=tok&pace=daily', 400],
    ['pace=fewer', 400],
    ['token=nope&pace=fewer', 404],
  ])('refuses %s', async (query, status) => {
    seed(prefs)
    expect((await post(query)).status).toBe(status)
    expect(fake.getTableRows('email_rotation')).toEqual([])
  })

  it('says it could not save while the table is missing', async () => {
    seed(prefs).forceError('email_rotation', missing)
    const res = await post('token=tok&pace=stopped')
    expect(res.status).toBe(503)
    expect(await res.text()).toContain('Email settings')
  })
})
