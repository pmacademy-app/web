/**
 * Lifecycle sequence segmentation (Phase 1.5).
 *
 * These sequences reconnect the return path for users who signed up but never built a
 * learning habit. Each is a pure, deterministic classification over a snapshot of data
 * that already exists in the product (users + user_lesson_progress + the streak
 * fields) — no new state is introduced.
 *
 *   A — D+1 Never Started      : signed up ~1 day ago, no learning progress at all.
 *   D, D+3 Never Started       : signed up ~3 days ago, still no learning progress at all.
 *   B — D+3 Started, Not Done  : signed up ~3 days ago, began a lesson but has not yet
 *                                completed the first milestone (any completed lesson).
 *   C — Streak Broken → Quiet  : previously built a streak, it broke, and they have
 *                                since gone quiet (3 to 9 days without activity; one email per lapse).
 *
 *   D7 / D14 / D30           : signed up that long ago (7 day window) and never opened a lesson.
 *   Streak at risk           : evening only, a streak of 3 or more that ends at tonight's midnight.
 *
 * Each user gets AT MOST ONE sequence per run (the first match whose email is switched on and
 * not already used) so a single scheduler execution never sends the same person two lifecycle emails.
 */

import { WEEKLY_EMAIL_KEYS } from '@/lib/growth/weekly-emails'

/** Every sequence, in the order one learner is offered them. */
export const LIFECYCLE_SEQUENCE_KEYS = [
  'lifecycle.streak_at_risk',
  'lifecycle.freeze_used',
  'lifecycle.d1_never_started',
  'lifecycle.d3_never_started',
  'lifecycle.d3_started_not_finished',
  'lifecycle.streak_broken',
  'lifecycle.d7_never_started',
  'lifecycle.d14_never_started',
  'lifecycle.d30_never_started',
  // Follow-ups (lib/growth/follow-ups.ts). The weekly ten stay last: they never take another's slot.
  'lifecycle.d60_quiet',
  'lifecycle.d90_quiet',
  'lifecycle.lesson_below_70',
  'lifecycle.capstone_draft',
  'lifecycle.capstone_changes',
  'lifecycle.next_module',
  'lifecycle.certificate_followup',
  ...WEEKLY_EMAIL_KEYS,
] as const

export type LifecycleSequenceKey = (typeof LIFECYCLE_SEQUENCE_KEYS)[number]

/** First day of each later never-started window; each stays open for `NEVER_STARTED_WINDOW_DAYS`. */
const NEVER_STARTED_START_DAYS = [
  ['lifecycle.d7_never_started', 7],
  ['lifecycle.d14_never_started', 14],
  ['lifecycle.d30_never_started', 30],
] as const
const NEVER_STARTED_WINDOW_DAYS = 7

export const STREAK_AT_RISK_MIN_STREAK = 3

/** Signup-age window (days) for the D+1 never-started sequence. */
export const D1_MIN_AGE_DAYS = 1
export const D1_MAX_AGE_DAYS = 2

/** Signup-age window (days) for the D+3 started-but-not-finished sequence. */
export const D3_MIN_AGE_DAYS = 3
export const D3_MAX_AGE_DAYS = 4

/** Signup-age window (days) for the D+3 never-started sequence (still zero progress after day 2). */
export const D3_NEVER_STARTED_MIN_AGE_DAYS = 3
export const D3_NEVER_STARTED_MAX_AGE_DAYS = 4

/** A previously-active learner counts as "quiet" once this many days pass with no activity. */
export const STREAK_BROKEN_QUIET_MIN_DAYS = 3
/** Exclusive. A week long, so an email limit on day 3 only delays the email. */
export const STREAK_BROKEN_QUIET_MAX_DAYS = 10

/**
 * Minimum longest-ever streak that marks a learner as having genuinely built a habit.
 * Guards Sequence C against firing for users who never established a streak at all.
 */
export const STREAK_BROKEN_MIN_LONGEST_STREAK = 2

/**
 * Minimal snapshot needed to classify a user into a lifecycle sequence. Every field is
 * read from existing tables (`users` + aggregates over `user_lesson_progress`).
 */
export interface LifecycleUserSnapshot {
  /** users.created_at (ISO timestamp). */
  createdAt: string
  /** users.current_streak. */
  currentStreak: number
  /** users.longest_streak. */
  longestStreak: number
  /** users.last_streak_date — local YYYY-MM-DD of last streak-qualifying activity, or null. */
  lastStreakDate: string | null
  /** Has at least one `user_lesson_progress` row (started any lesson). */
  hasAnyProgress: boolean
  /** Has at least one `user_lesson_progress` row with status 'completed' (first milestone reached). */
  hasCompletedLesson: boolean
  /** The user's local date (YYYY-MM-DD) at evaluation time — used for the quiet-window math. */
  localDate: string
}

/** Whole-day difference between two YYYY-MM-DD local date strings (`a - b`), or null if unparseable. */
export function daysBetweenLocalDates(a: string, b: string): number | null {
  const parse = (s: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
    if (!m) return null
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  const am = parse(a)
  const bm = parse(b)
  if (am === null || bm === null) return null
  return Math.round((am - bm) / (24 * 60 * 60 * 1000))
}

/** Signup age in fractional days relative to `nowUtc`. */
export function signupAgeDays(createdAt: string, nowUtc: Date): number {
  const created = new Date(createdAt).getTime()
  if (Number.isNaN(created)) return Number.POSITIVE_INFINITY
  return (nowUtc.getTime() - created) / (24 * 60 * 60 * 1000)
}

/** D: signed up ~3 days ago and still has no progress at all (the D+1 email did not land). */
export function qualifiesD3NeverStarted(snap: LifecycleUserSnapshot, nowUtc: Date): boolean {
  const age = signupAgeDays(snap.createdAt, nowUtc)
  return age >= D3_NEVER_STARTED_MIN_AGE_DAYS && age < D3_NEVER_STARTED_MAX_AGE_DAYS && !snap.hasAnyProgress
}

/** A — signed up ~1 day ago and has never started a lesson. */
export function qualifiesD1NeverStarted(snap: LifecycleUserSnapshot, nowUtc: Date): boolean {
  const age = signupAgeDays(snap.createdAt, nowUtc)
  return age >= D1_MIN_AGE_DAYS && age < D1_MAX_AGE_DAYS && !snap.hasAnyProgress
}

/** B — signed up ~3 days ago, started a lesson, but has not completed the first milestone. */
export function qualifiesD3StartedNotFinished(snap: LifecycleUserSnapshot, nowUtc: Date): boolean {
  const age = signupAgeDays(snap.createdAt, nowUtc)
  return (
    age >= D3_MIN_AGE_DAYS &&
    age < D3_MAX_AGE_DAYS &&
    snap.hasAnyProgress &&
    !snap.hasCompletedLesson
  )
}

/** C — previously built a streak (>= 2), it is now broken (0), and they have gone quiet. */
export function qualifiesStreakBroken(snap: LifecycleUserSnapshot): boolean {
  if (snap.currentStreak !== 0) return false
  if (snap.longestStreak < STREAK_BROKEN_MIN_LONGEST_STREAK) return false
  if (!snap.lastStreakDate) return false
  const quietDays = daysBetweenLocalDates(snap.localDate, snap.lastStreakDate)
  if (quietDays === null) return false
  return quietDays >= STREAK_BROKEN_QUIET_MIN_DAYS && quietDays < STREAK_BROKEN_QUIET_MAX_DAYS
}

/**
 * Streak of 3 or more, last study day yesterday and no freeze to cover today. `studyDate` is
 * today in the zone `lastStreakDate` was written in. The caller adds the evening hour and the
 * "nothing earned since midnight" check.
 */
export function qualifiesStreakAtRisk(input: {
  currentStreak: number
  freezesAvailable: number
  lastStreakDate: string | null
  studyDate: string
}): boolean {
  return (
    input.currentStreak >= STREAK_AT_RISK_MIN_STREAK &&
    input.freezesAvailable <= 0 &&
    !!input.lastStreakDate &&
    daysBetweenLocalDates(input.studyDate, input.lastStreakDate) === 1
  )
}

/**
 * A streak of 3 or more whose freeze covers yesterday: last study day two days ago, so today
 * is the last chance. The caller adds the hour.
 */
export function qualifiesFreezeUsed(input: {
  currentStreak: number
  freezesAvailable: number
  lastStreakDate: string | null
  studyDate: string
}): boolean {
  return (
    input.currentStreak >= STREAK_AT_RISK_MIN_STREAK &&
    input.freezesAvailable > 0 &&
    !!input.lastStreakDate &&
    daysBetweenLocalDates(input.studyDate, input.lastStreakDate) === 2
  )
}

/**
 * The daytime sequences a user matches, in priority order (streak at risk is the evening one,
 * see `qualifiesStreakAtRisk`).
 */
export function matchLifecycleSequences(snap: LifecycleUserSnapshot, nowUtc: Date): LifecycleSequenceKey[] {
  const matches: LifecycleSequenceKey[] = []
  if (qualifiesD1NeverStarted(snap, nowUtc)) matches.push('lifecycle.d1_never_started')
  if (qualifiesD3NeverStarted(snap, nowUtc)) matches.push('lifecycle.d3_never_started')
  if (qualifiesD3StartedNotFinished(snap, nowUtc)) matches.push('lifecycle.d3_started_not_finished')
  if (qualifiesStreakBroken(snap)) matches.push('lifecycle.streak_broken')
  if (!snap.hasAnyProgress) {
    const age = signupAgeDays(snap.createdAt, nowUtc)
    for (const [key, start] of NEVER_STARTED_START_DAYS) {
      if (age >= start && age < start + NEVER_STARTED_WINDOW_DAYS) matches.push(key)
    }
  }
  return matches
}

/** The first daytime sequence a user matches, or `null`. */
export function resolveLifecycleSequence(
  snap: LifecycleUserSnapshot,
  nowUtc: Date
): LifecycleSequenceKey | null {
  return matchLifecycleSequences(snap, nowUtc)[0] ?? null
}
