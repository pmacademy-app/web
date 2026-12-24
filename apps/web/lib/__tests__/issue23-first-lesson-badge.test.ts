/**
 * ISSUE-23, second half: completing a lesson awards the badges earned by studying, "First Step"
 * (`first_lesson`) first of all.
 *
 * Until this fix the only live caller of the badge evaluator was the capstone submit route, so a
 * learner who finished lessons but never submitted a capstone never got a `user_badges` row
 * (about 10 holders for about 118 learners with a completed lesson, seen 2026-12-23).
 *
 * These tests drive the real quiz completion path and the real evaluator against the shared
 * in-memory database, and assert on the rows and events that come out.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'

const mocks = vi.hoisted(() => ({
  db: null as unknown,
  dispatch: vi.fn(),
  streak: vi.fn(),
  logSystemError: vi.fn(),
}))

// Outside a request scope after() throws and lessons-db runs its completion hooks inline.
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: () => {
    throw new Error('`after` was called outside a request scope.')
  },
}))
vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createServiceRoleClient: () => mocks.db,
}))
vi.mock('@/lib/streaks/streaks-db', () => ({ updateUserStreak: mocks.streak }))
vi.mock('@/lib/referral/referral-service', () => ({
  onFirstLessonCompletedReferralCheck: vi.fn().mockResolvedValue({ rewarded: false }),
}))
vi.mock('@/lib/notifications/dispatcher', () => ({ globalNotificationDispatcher: { dispatch: mocks.dispatch } }))
vi.mock('@/lib/notifications/events/connectors', () => ({ initializeNotificationConnectors: vi.fn() }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: mocks.logSystemError }))

import { BADGE_DEFINITIONS } from '@/config/badges'
import { recordQuizAttemptAction } from '@/lib/academy/lessons-db'
import { MODULE_LESSON_MAP } from '@/lib/curriculum-registry'
import { resetProgress } from '@/lib/settings/settings-service'

const USER = 'user-1'
const LESSON = 'les_04ix6b'
const EARLIER_LESSON = 'les_zoyq8a'
const attempts = [{ question_id: `q-${LESSON}-1`, selected_option: 0 }]

const badgeId = (key: string) => `badge-${key}`

interface ProgressRow extends Record<string, unknown> {
  user_id: string
  lesson_id: string
  status: string
}

/** A learner with the column defaults a new account has, and the full badge catalog. */
function seedDb(
  opts: { progress?: ProgressRow[]; passes?: boolean; retake?: boolean; user?: Record<string, unknown> } = {}
): SupabaseFake {
  const db = new SupabaseFake()
  db.seed('users', [
    {
      id: USER,
      email: 'learner@example.com',
      name: 'Learner',
      username: null,
      level: 1,
      total_xp: 25,
      current_streak: 1,
      longest_streak: 1,
      streak_freezes_available: 0,
      // The column default: every new account's portfolio is public.
      is_portfolio_public: true,
      ...opts.user,
    },
  ])
  db.seed('badges', BADGE_DEFINITIONS.map((b) => ({ id: badgeId(b.key), key: b.key })))
  db.seed('user_lesson_progress', opts.progress ?? [])
  // Writes the progress row the way the database function does.
  db.setRpcHandler('record_lesson_quiz_completion', (args) => {
    const completed = opts.passes !== false
    if (opts.retake) {
      const row = db.getTableRows('user_lesson_progress').find((r) => r.lesson_id === args?.p_lesson_id)!
      Object.assign(row, { quiz_score: args?.p_score_percentage, quiz_attempts: 2 })
      return { success: true, status: 'completed', is_passed: true, is_newly_completed: false, total_xp_awarded: 0 }
    }
    db.getTableRows('user_lesson_progress').push({
      user_id: args?.p_user_id,
      lesson_id: args?.p_lesson_id,
      status: completed ? 'completed' : 'in_progress',
      // Not perfect, so a first lesson earns "First Step" alone.
      quiz_score: 80,
      quiz_attempts: 1,
    })
    return {
      success: true,
      status: completed ? 'completed' : 'in_progress',
      is_passed: completed,
      is_newly_completed: completed,
      is_first_attempt: true,
      total_xp_awarded: 10,
    }
  })
  mocks.db = db
  return db
}

const completeLesson = (db: SupabaseFake) =>
  recordQuizAttemptAction(db as unknown as SupabaseClient<Database>, USER, LESSON, attempts)

const heldBadgeIds = (db: SupabaseFake) => db.getTableRows('user_badges').map((row) => row.badge_id)

const badgeEvents = () =>
  mocks.dispatch.mock.calls
    .map((call) => call[0] as { id: string; event: string; payload: Record<string, unknown> })
    .filter((event) => event.event === 'badge.earned')

beforeEach(() => {
  mocks.dispatch.mockReset().mockResolvedValue({ dispatched: true })
  mocks.streak.mockReset().mockResolvedValue(undefined)
  mocks.logSystemError.mockReset().mockResolvedValue(null)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('First Step badge on lesson completion (ISSUE-23)', () => {
  it('awards the badge and announces it once when a learner completes their first lesson', async () => {
    const db = seedDb()

    await completeLesson(db)

    expect(db.getTableRows('user_badges')).toEqual([
      expect.objectContaining({ user_id: USER, badge_id: badgeId('first_lesson'), earned_at: expect.any(String) }),
    ])
    expect(badgeEvents().map((event) => event.id)).toEqual([`badge-${USER}-first_lesson`])
    expect(mocks.logSystemError).not.toHaveBeenCalled()
  })

  it('awards it on the next completion to a learner whose earlier lessons never earned it', async () => {
    const db = seedDb({ progress: [{ user_id: USER, lesson_id: EARLIER_LESSON, status: 'completed' }] })

    await completeLesson(db)

    expect(heldBadgeIds(db)).toEqual([badgeId('first_lesson')])
  })

  it('neither awards nor announces it again to a learner who already holds it', async () => {
    const db = seedDb({ progress: [{ user_id: USER, lesson_id: EARLIER_LESSON, status: 'completed' }] })
    db.seed('user_badges', [{ user_id: USER, badge_id: badgeId('first_lesson'), earned_at: '2026-10-01T00:00:00Z' }])

    await completeLesson(db)

    expect(db.getTableRows('user_badges')).toEqual([
      { user_id: USER, badge_id: badgeId('first_lesson'), earned_at: '2026-10-01T00:00:00Z' },
    ])
    expect(badgeEvents()).toEqual([])
  })

  it('awards nothing else, so the public-by-default portfolio does not earn "Public Craftsman"', async () => {
    const db = seedDb()

    await completeLesson(db)

    expect(heldBadgeIds(db)).not.toContain(badgeId('portfolio_published'))
    expect(badgeEvents()).toHaveLength(1)
  })

  it('a full progress reset takes it away, and the next completed lesson earns it again', async () => {
    const db = seedDb()
    await completeLesson(db)

    await resetProgress(db as unknown as SupabaseClient<Database>, USER)
    expect(heldBadgeIds(db)).toEqual([])

    await completeLesson(db)
    expect(heldBadgeIds(db)).toEqual([badgeId('first_lesson')])
    // Same event id both times: it is the idempotency key, so the learner is emailed once.
    expect(new Set(badgeEvents().map((event) => event.id))).toEqual(new Set([`badge-${USER}-first_lesson`]))
  })

  it('does not award it when the quiz attempt leaves the lesson unfinished', async () => {
    const db = seedDb({ passes: false })

    await completeLesson(db)

    expect(heldBadgeIds(db)).toEqual([])
  })

  it('still awards it when the streak update and the lesson notifications fail', async () => {
    const db = seedDb()
    mocks.streak.mockRejectedValue(new Error('streak unavailable'))
    mocks.dispatch.mockRejectedValue(new Error('notifications unavailable'))

    await expect(completeLesson(db)).resolves.toMatchObject({ success: true })

    expect(heldBadgeIds(db)).toEqual([badgeId('first_lesson')])
  })
})

describe('the other badges earned by studying (ISSUE-23)', () => {
  const completed = (lessonId: string, score = 80): ProgressRow => ({
    user_id: USER,
    lesson_id: lessonId,
    status: 'completed',
    quiz_score: score,
    quiz_attempts: 1,
  })
  const restOfModule = MODULE_LESSON_MAP.foundations.filter((id) => id !== LESSON)

  it('awards every badge a completed lesson earns, and sends one email that names them all', async () => {
    const db = seedDb({
      progress: restOfModule.map((id) => completed(id)),
      user: { level: 4, total_xp: 1200, current_streak: 7, longest_streak: 7 },
    })

    await completeLesson(db)

    const keys = ['first_lesson', 'module_complete', 'first_level_up', 'xp_1000', 'streak_7']
    expect(heldBadgeIds(db)).toEqual(expect.arrayContaining(keys.map(badgeId)))
    const events = badgeEvents()
    expect(events).toHaveLength(heldBadgeIds(db).length)
    expect(events.filter((event) => event.payload.sendEmail !== false)).toEqual([events[0]])
    expect(events[0].payload.otherBadges).toEqual(
      events.slice(1).map(({ payload }) => ({
        key: payload.badgeKey,
        name: payload.badgeName,
        description: payload.badgeDescription,
      }))
    )
  })

  it('never awards a badge for holding a freeze or for the public-by-default portfolio', async () => {
    const db = seedDb({ user: { streak_freezes_available: 2, is_portfolio_public: true } })

    await completeLesson(db)

    expect(heldBadgeIds(db)).not.toContain(badgeId('streak_comeback'))
    expect(heldBadgeIds(db)).not.toContain(badgeId('portfolio_published'))
  })

  it('awards "Quiz Master" when a retake makes the tenth perfect quiz, and not before', async () => {
    const perfect = Object.values(MODULE_LESSON_MAP).flat().filter((id) => id !== LESSON).slice(0, 9)
    const db = seedDb({ progress: [...perfect.map((id) => completed(id, 100)), completed(LESSON, 80)], retake: true })
    const answer = (option: number) =>
      recordQuizAttemptAction(db as unknown as SupabaseClient<Database>, USER, LESSON, [
        { question_id: `q-${LESSON}-1`, selected_option: option },
      ])

    expect(await answer(1)).toMatchObject({ isPerfect: false })
    expect(heldBadgeIds(db)).toEqual([])
    expect(await answer(0)).toMatchObject({ isPerfect: true })
    expect(heldBadgeIds(db)).toContain(badgeId('quiz_master'))
  })
})

describe('a badge that could not be saved is reported, never lost in silence (ISSUE-23)', () => {
  const reported = () => mocks.logSystemError.mock.calls.map((call) => call[0] as { message: string; userId: string })

  it('reports a failed insert, and the learner still gets their result', async () => {
    const db = seedDb()
    db.forceError('user_badges', Object.assign(new Error('permission denied'), { code: '42501' }))

    await expect(completeLesson(db)).resolves.toMatchObject({ success: true, isNewlyCompleted: true })

    expect(reported()).toEqual([expect.objectContaining({ userId: USER, message: expect.stringContaining('first_lesson') })])
    expect(badgeEvents()).toEqual([])
  })

  it('reports an earned badge that has no row in the catalog', async () => {
    const db = seedDb()
    db.seed('badges', [])

    await completeLesson(db)

    expect(reported()).toEqual([expect.objectContaining({ message: expect.stringContaining('first_lesson') })])
  })

  it('reports a failed progress read instead of treating the learner as having no lessons', async () => {
    const db = seedDb()
    db.forceError('user_lesson_progress', new Error('progress read failed'))

    await completeLesson(db)

    expect(reported()).toEqual([expect.objectContaining({ message: expect.stringContaining('progress read failed') })])
  })

  it('treats a concurrent award (unique violation) as already earned: no report, no second email', async () => {
    const db = seedDb()
    db.forceError('user_badges', Object.assign(new Error('duplicate key'), { code: '23505' }))

    await completeLesson(db)

    expect(mocks.logSystemError).not.toHaveBeenCalled()
    expect(badgeEvents()).toEqual([])
  })
})
