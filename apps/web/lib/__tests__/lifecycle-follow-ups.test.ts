import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// The follow-up emails: who gets each one, with what, and the near misses.

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(),
  nudges: vi.fn(),
  inApp: vi.fn(),
  posts: vi.fn(),
  log: vi.fn(),
  off: new Set<string>(),
}))

vi.mock('@/lib/notifications/frequency-cap', () => ({
  loadFrequencyHistory: vi.fn(async () => new Map()),
  isFrequencyCapped: () => false,
}))
vi.mock('@/lib/notifications/queue/processor', () => ({ enqueueNotificationItem: mocks.enqueue }))
vi.mock('@/lib/growth/proof-nudges-run', () => ({ runProofNudgesForPage: mocks.nudges }))
vi.mock('@/lib/growth/proof-state-db', () => ({ loadProofStates: vi.fn(async () => new Map()) }))
vi.mock('@/lib/notifications/in-app/service', () => ({ createInAppNotification: mocks.inApp }))
vi.mock('@/lib/blog', async (original) => ({
  ...(await original<typeof import('@/lib/blog')>()),
  fetchBlogPosts: mocks.posts,
}))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: mocks.log }))
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: {
    isGlobalPauseActive: vi.fn(async () => false),
    isAutomationEnabled: vi.fn(async (key: string) => !mocks.off.has(key)),
  },
}))

import * as supabaseModule from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'
import { runLifecycle } from '@/lib/growth/lifecycle-run'
import { digestWeekday } from '@/lib/growth/follow-ups'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { WEEKLY_EMAIL_KEYS } from '@/lib/growth/weekly-emails'
import { MODULE_SLUGS } from '@/lib/curriculum/module-meta'

/** Friday 25 December 2026, 10:30 and 20:30 in India. */
const MORNING = new Date('2026-12-25T05:00:00Z')
const EVENING = new Date('2026-12-25T15:00:00Z')
const APP = 'https://dashboard.prodily.app'
const SITE = 'https://prodily.app'

/** Noon in India, `days` local days before 25 December. */
const ago = (days: number) => new Date(Date.parse('2026-12-25T06:30:00Z') - days * 86_400_000).toISOString()
const day = (days: number) => ago(days).slice(0, 10)

/** Ids whose digest day is, or is not, Friday. */
const idFor = (friday: boolean) => Array.from({ length: 50 }, (_, i) => `u-${i}`).find((id) => (digestWeekday(id) === 5) === friday)!
const U = idFor(false)
const FRI = idFor(true)

const user = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  email: `${id}@example.com`,
  name: 'Asha',
  created_at: '2026-01-01T00:00:00Z',
  current_streak: 0,
  longest_streak: 0,
  streak_freezes_available: 0,
  last_streak_date: day(1),
  timezone: 'UTC',
  ...over,
})
const progress = (userId: string, lesson: string, over: Record<string, unknown> = {}) => ({
  user_id: userId,
  lesson_id: lesson,
  status: 'completed',
  quiz_attempts: 0,
  completed_at: ago(40),
  ...over,
})
const post = (slug: string, daysOld: number) => ({ slug, title: slug, description: `about ${slug}`, publishAt: ago(daysOld) })

const [first, second] = getLessonIdsForModule(MODULE_SLUGS[0])

let fake: SupabaseFake
function seed(users: Array<Record<string, unknown>>, tables: Record<string, Array<Record<string, unknown>>> = {}) {
  fake = new SupabaseFake()
  for (const [table, rows] of Object.entries(tables)) fake.seed(table, rows)
  fake.seed('users', users)
  vi.spyOn(supabaseModule, 'createServiceRoleClient').mockReturnValue(fake as never)
  return fake
}
const run = (now = MORNING, over: { dryRun?: boolean; force?: boolean } = {}) =>
  runLifecycle({ source: 'cron', dryRun: false, force: false, now, ...over })
const emails = () => mocks.enqueue.mock.calls.map((c) => c[0])
const email = () => {
  expect(emails()).toHaveLength(1)
  return emails()[0]
}
const base = (sequence: string) => ({ userName: 'Asha', sequence, appUrl: APP })

beforeEach(() => {
  mocks.off.clear()
  mocks.enqueue.mockReset().mockResolvedValue({ success: true })
  mocks.nudges.mockReset().mockResolvedValue({ sent: { 'nudge.portfolio_ready': 0, 'nudge.fellow_eligible': 0 }, heldOut: 0, failed: 0 })
  mocks.inApp.mockReset().mockResolvedValue({ success: true })
  mocks.posts.mockReset().mockResolvedValue([])
  mocks.log.mockReset()
})
afterEach(() => vi.restoreAllMocks())

describe('freeze used', () => {
  const frozen = (over: Record<string, unknown> = {}) =>
    user(U, { current_streak: 4, longest_streak: 4, streak_freezes_available: 1, last_streak_date: day(2), ...over })

  it('goes in the evening and expires at local midnight', async () => {
    seed([frozen()])
    await run(EVENING)
    expect(email()).toMatchObject({
      templateKey: 'lifecycle.freeze_used',
      idempotencyKey: `lifecycle.freeze_used-${U}-2026-12-25`,
      templateVariables: { ...base('lifecycle.freeze_used'), currentStreak: 4, lessonUrl: `${APP}${lessonPath(MODULE_SLUGS[0], first)}` },
      expiresAt: new Date('2026-12-25T18:30:00Z'),
    })
  })

  it.each([
    ['missed nothing', { last_streak_date: day(1) }],
    ['two days missed', { last_streak_date: day(3) }],
    ['no freeze', { streak_freezes_available: 0 }],
    ['a streak of 2', { current_streak: 2 }],
  ])('does not go with %s', async (_why, over) => {
    seed([frozen(over)])
    await run(EVENING)
    expect(emails().map((e) => e.templateKey)).not.toContain('lifecycle.freeze_used')
    expect(mocks.inApp).not.toHaveBeenCalled()
  })

  it('does not go after XP was earned today', async () => {
    seed([frozen()], { xp_events: [{ id: 'x', user_id: U, created_at: ago(0) }] })
    await run(EVENING)
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('shows the in-app note once a day, gated by the switch, never on a dry run', async () => {
    seed([frozen()])
    await run()
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
    // The same key both times: the in-app service keeps one row per key.
    expect(new Set(mocks.inApp.mock.calls.map((c) => c[0].idempotencyKey))).toEqual(new Set([`streak-freeze-${U}-2026-12-25`]))

    mocks.inApp.mockClear()
    await run(MORNING, { dryRun: true })
    mocks.off.add('lifecycle.freeze_used')
    await run()
    expect(mocks.inApp).not.toHaveBeenCalled()
  })

  it('keeps the day free of morning follow-ups', async () => {
    seed([frozen()], { capstone_submissions: [{ id: 'c1', user_id: U, module_slug: 'discovery', status: 'draft', submitted_at: ago(6) }] })
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })
})

describe('quiet for 60 and 90 days', () => {
  it.each([
    [59, null],
    [60, 'lifecycle.d60_quiet'],
    [66, 'lifecycle.d60_quiet'],
    [67, null],
    [89, null],
    [90, 'lifecycle.d90_quiet'],
    [97, null],
  ])('%i days', async (days, key) => {
    mocks.posts.mockResolvedValue([post('a', 1), post('b', 2), post('c', 3), post('d', 4)])
    seed([user(U, { last_streak_date: day(days) })])
    await run()
    if (!key) return expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(email()).toMatchObject({ templateKey: key, idempotencyKey: `${key}-${U}-${day(days)}` })
    expect(email().templateVariables).toEqual({
      ...base(key),
      proofStepText: null,
      proofStepUrl: null,
      posts: ['a', 'b', 'c'].map((slug) => ({ title: slug, url: `${SITE}/blog/${slug}`, excerpt: `about ${slug}` })),
    })
  })

  it('counts from signup for a learner who never studied', async () => {
    seed([user(U, { last_streak_date: null, created_at: ago(60) })])
    await run()
    expect(email().idempotencyKey).toBe(`lifecycle.d60_quiet-${U}-${day(60)}`)
  })
})

describe('lesson below 70', () => {
  const tried = (lesson: string, days: number) => ({ id: `${lesson}-${days}`, user_id: U, lesson_id: lesson, attempted_at: ago(days) })
  const open = (lesson: string) => progress(U, lesson, { status: 'in_progress', quiz_attempts: 1, completed_at: null })

  it('takes the newest try, once per lesson', async () => {
    seed([user(U)], { user_lesson_progress: [open(first), open(second)], quiz_attempts: [tried(first, 5), tried(second, 2)] })
    await run()
    expect(email()).toMatchObject({
      templateKey: 'lifecycle.lesson_below_70',
      idempotencyKey: `lifecycle.lesson_below_70-${U}-${second}`,
      templateVariables: { ...base('lifecycle.lesson_below_70'), lessonUrl: `${APP}${lessonPath(MODULE_SLUGS[0], second)}?tab=quiz` },
    })
    expect(email().templateVariables.lessonTitle).toEqual(expect.any(String))

    mocks.enqueue.mockClear()
    fake.seed('email_queue', [{ idempotency_key: `lifecycle.lesson_below_70-${U}-${second}` }])
    await run()
    expect(email().idempotencyKey).toBe(`lifecycle.lesson_below_70-${U}-${first}`)
  })

  it.each([
    ['tried yesterday', [open(first)], [1]],
    ['tried 10 days ago', [open(first)], [10]],
    ['tried again since', [open(first)], [4, 1]],
    ['passed', [progress(U, first, { quiz_attempts: 2 })], [3]],
  ])('does not go when %s', async (_why, rows, days) => {
    seed([user(U)], { user_lesson_progress: rows, quiz_attempts: days.map((d) => tried(first, d)) })
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })
})

describe('capstones', () => {
  const row = (over: Record<string, unknown>) => ({
    id: 'c1',
    user_id: U,
    module_slug: 'discovery',
    status: 'draft',
    submitted_at: ago(5),
    reviewed_at: null,
    review_history: null,
    is_public: true,
    ...over,
  })
  const asked = (days: number, over: Record<string, unknown> = {}) =>
    row({ status: 'reviewed', submitted_at: ago(20), reviewed_at: ago(days), review_history: [{ action: 'request_changes' }], ...over })

  it('reminds about an untouched draft', async () => {
    seed([user(U)], { capstone_submissions: [row({})] })
    await run()
    expect(email()).toMatchObject({
      templateKey: 'lifecycle.capstone_draft',
      idempotencyKey: `lifecycle.capstone_draft-${U}-c1`,
      templateVariables: { ...base('lifecycle.capstone_draft'), capstoneTitle: expect.any(String), capstoneUrl: `${APP}/capstones/discovery` },
    })
  })

  it('reminds about requested changes, keyed by the review date', async () => {
    seed([user(U)], { capstone_submissions: [asked(5)] })
    await run()
    expect(email()).toMatchObject({
      templateKey: 'lifecycle.capstone_changes',
      idempotencyKey: `lifecycle.capstone_changes-${U}-c1-${ago(5)}`,
      templateVariables: { ...base('lifecycle.capstone_changes'), capstoneUrl: `${APP}/capstones/discovery` },
    })
  })

  it.each([
    ['a draft of 4 days', [row({ submitted_at: ago(4) })]],
    ['a draft of 13 days', [row({ submitted_at: ago(13) })]],
    ['a review 4 days old', [asked(4)]],
    ['a review 13 days old', [asked(13)]],
    ['resubmitted', [asked(6, { status: 'submitted' })]],
    ['an approved module', [asked(6), row({ id: 'c0', status: 'reviewed', submitted_at: ago(60), review_history: [{ action: 'approve' }] })]],
    ['improving an approved one', [asked(6, { review_history: [{ action: 'approve' }, { action: 'request_changes' }] })]],
    ['an older draft behind a newer submission', [row({ submitted_at: ago(8) }), row({ id: 'c2', status: 'submitted', submitted_at: ago(1) })]],
  ])('does not go with %s', async (_why, rows) => {
    seed([user(U)], { capstone_submissions: rows })
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })
})

describe('next module', () => {
  const finished = (slug: string, days: number) =>
    getLessonIdsForModule(slug).map((id, i) => progress(U, id, { completed_at: ago(i === 0 ? days : 40) }))
  const [one, two] = MODULE_SLUGS

  it('names the next module once the last lesson is 3 days old', async () => {
    seed([user(U)], { user_lesson_progress: finished(one, 3) })
    await run()
    expect(email()).toMatchObject({
      templateKey: 'lifecycle.next_module',
      idempotencyKey: `lifecycle.next_module-${U}-${one}`,
      templateVariables: {
        ...base('lifecycle.next_module'),
        moduleTitle: expect.any(String),
        nextModuleTitle: expect.any(String),
        nextModuleUrl: `${APP}${lessonPath(two, getLessonIdsForModule(two)[0])}`,
      },
    })
  })

  it.each([
    ['finished 2 days ago', finished(one, 2)],
    ['finished 11 days ago', finished(one, 11)],
    ['one lesson short', finished(one, 3).slice(1)],
    ['the next module started', [...finished(one, 3), progress(U, getLessonIdsForModule(two)[0], { status: 'in_progress' })]],
    ['the last module', finished(MODULE_SLUGS[MODULE_SLUGS.length - 1], 3)],
  ])('does not go when %s', async (_why, rows) => {
    seed([user(U)], { user_lesson_progress: rows })
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })
})

describe('certificate follow-up', () => {
  const cert = (over: Record<string, unknown> = {}) => ({
    id: 'cert-1',
    user_id: U,
    certificate_code: 'PMA-2026-ABC',
    type: 'module',
    module_slug: 'discovery',
    career_title: 'Associate PM',
    issued_at: ago(3),
    ...over,
  })

  it('links LinkedIn, the verify page, an invite and a review', async () => {
    seed([user(U)], { certificates: [cert()] })
    await run()
    expect(email()).toMatchObject({ idempotencyKey: `lifecycle.certificate_followup-${U}-cert-1` })
    expect(email().templateVariables).toMatchObject({
      ...base('lifecycle.certificate_followup'),
      certificateTitle: expect.any(String),
      linkedInUrl: expect.stringContaining('https://www.linkedin.com/profile/add?'),
      verificationUrl: `${SITE}/verify/PMA-2026-ABC`,
      inviteUrl: `${APP}/settings?tab=referrals`,
      testimonialUrl: `${APP}/dashboard?review=1`,
    })
  })

  it('never expires, but a follow-up about something still open does after 2 days', async () => {
    seed([user(U)], { certificates: [cert()] })
    await run()
    expect(email().expiresAt).toBeUndefined()
    mocks.enqueue.mockClear()
    seed([user(U)], { capstone_submissions: [{ id: 'c1', user_id: U, module_slug: 'discovery', status: 'draft', submitted_at: ago(6) }] })
    await run()
    expect(email().expiresAt).toEqual(new Date(MORNING.getTime() + 2 * 24 * 60 * 60 * 1000))
  })

  it('asks for no second review', async () => {
    seed([user(U)], { certificates: [cert()], testimonials: [{ user_id: U }] })
    await run()
    expect(email().templateVariables.testimonialUrl).toBeNull()
  })

  it.each([
    ['2 days old', { issued_at: ago(2) }],
    ['11 days old', { issued_at: ago(11) }],
    ['a test certificate', { certificate_code: 'TEST-PMA-2026-ABC' }],
  ])('does not go when %s', async (_why, over) => {
    seed([user(U)], { certificates: [cert(over)] })
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('a failed read costs only its own key, and is logged once', async () => {
    mocks.posts.mockResolvedValue([post('a', 1)])
    seed([user(U), user('u-quiet', { last_streak_date: day(60) })]).forceError('certificates', new Error('down'))
    await run()
    expect(emails().map((e) => e.templateKey)).toEqual(['lifecycle.d60_quiet'])
    expect(mocks.log).toHaveBeenCalledTimes(1)
  })

  it('switched off sends nothing, and a dry run counts it while writing nothing', async () => {
    mocks.off.add('lifecycle.certificate_followup')
    seed([user(U)], { certificates: [cert()] })
    await run()
    const dry = await run(MORNING, { dryRun: true })
    expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(dry.queuedBySequence['lifecycle.certificate_followup']).toBe(1)
  })
})

describe('weekly digest', () => {
  const quiet = (id = FRI, over: Record<string, unknown> = {}) => user(id, { last_streak_date: day(40), ...over })
  const earlier = (days: number) => ({
    id: 'q1',
    user_id: FRI,
    template_key: 'lifecycle.weekly_digest',
    created_at: ago(days),
    status: 'delivered',
    priority: 18,
    delivered_at: ago(days),
  })
  // Only the first of the ten on; the rotation is tested in weekly-emails.test.ts.
  beforeEach(() => {
    for (const key of WEEKLY_EMAIL_KEYS.slice(1)) mocks.off.add(key)
    mocks.posts.mockResolvedValue([post('new', 1), post('old', 20)])
  })
  const saved = (unanswered: number, days: number) => ({
    email_rotation: [{ user_id: FRI, had: [], round: 0, unanswered, pace: 'weekly', last_queue_id: 'q1', last_sent_at: ago(days) }],
  })

  it('goes on the learner weekday with posts and a lesson', async () => {
    seed([quiet()], { user_lesson_progress: [progress(FRI, first)] })
    await run()
    expect(email()).toMatchObject({ templateKey: 'lifecycle.weekly_digest', idempotencyKey: `lifecycle.weekly_digest-${FRI}-2026-W52` })
    expect(email().templateVariables).toMatchObject({
      ...base('lifecycle.weekly_digest'),
      lessonUrl: `${APP}${lessonPath(MODULE_SLUGS[0], second)}`,
      lessonTitle: expect.any(String),
    })
    expect(email().templateVariables.posts).toHaveLength(2)
  })

  it.each([
    ['another weekday', () => quiet(U)],
    ['quiet for 29 days', () => quiet(FRI, { last_streak_date: day(29) })],
  ])('does not go on %s', async (_why, learner) => {
    seed([learner()])
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('goes to nobody without a post from the last 7 days', async () => {
    mocks.posts.mockResolvedValue([post('old', 8)])
    seed([quiet()])
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('takes only the free room: 350 less today less 100', async () => {
    const second = Array.from({ length: 200 }, (_, i) => `v-${i}`).find((id) => digestWeekday(id) === 5)!
    const used = Array.from({ length: 249 }, (_, i) => ({
      id: `r${i}`,
      priority: 13,
      status: i % 2 ? 'delivered' : 'pending',
      delivered_at: ago(0),
    }))
    seed([quiet(), quiet(second)], { email_queue: used })
    expect((await run(MORNING, { dryRun: true })).queuedBySequence['lifecycle.weekly_digest']).toBe(1)
    await run()
    expect(emails()).toHaveLength(1)
  })

  it('sends none when the room cannot be counted', async () => {
    seed([quiet()]).forceError('email_queue', new Error('down'))
    await run()
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it.each([
    ['not clicked: one more unanswered', saved(3, 7), [], 4],
    ['clicked: back to 1', saved(3, 7), [{ email_queue_id: 'q1', event_type: 'email.clicked' }], 1],
    ['10 ignored: waits', saved(10, 7), [], null],
    ['10 ignored, 21 days on', saved(10, 21), [], 11],
  ])('%s', async (_why, tables, events, unanswered) => {
    seed([quiet()], { ...tables, email_queue: [earlier(7)], email_delivery_events: events })
    await run()
    if (unanswered === null) return expect(mocks.enqueue).not.toHaveBeenCalled()
    expect(email().templateKey).toBe('lifecycle.weekly_digest')
    expect(fake.getTableRows('email_rotation')[0].unanswered).toBe(unanswered)
  })

  it('comes after every other email', async () => {
    seed([quiet(FRI, { last_streak_date: day(60) })])
    await run()
    expect(email().templateKey).toBe('lifecycle.d60_quiet')
  })
})

describe('weekly goal nudge', () => {
  /** Friday 9:30 in India, the first hour of the default window. */
  const NINE = new Date('2026-12-25T04:00:00Z')
  const learner = () => user(U, { weekly_goal_lessons: 4 })

  it('is looked at once, in the first send hour, never on a dry run', async () => {
    seed([learner()])
    await run(NINE, { dryRun: true })
    await run(MORNING)
    expect(mocks.inApp).not.toHaveBeenCalled()
    await run(NINE)
    expect(mocks.inApp).toHaveBeenCalledTimes(1)
    expect(mocks.inApp.mock.calls[0][0].title).toBe('Weekly Goal Check-in')
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('is skipped silently while the goal column does not exist', async () => {
    const client = seed([learner()])
    const from = client.from.bind(client)
    vi.spyOn(client, 'from').mockImplementation((table) => {
      const builder = from(table)
      const select = builder.select.bind(builder)
      builder.select = (columns, options) =>
        columns?.includes('weekly_goal_lessons')
          ? ({ in: async () => ({ data: null, error: { message: 'column does not exist' } }) } as never)
          : select(columns, options)
      return builder
    })
    await run(NINE)
    expect(mocks.inApp).not.toHaveBeenCalled()
    expect(mocks.log).not.toHaveBeenCalled()
  })
})
