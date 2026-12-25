import { evaluateAndAwardBadges, type AwardBadgesOptions } from '@/lib/badges/badges-db'
import { logSystemError } from '@/lib/monitoring/logger'
import { createServiceRoleClient } from '@/lib/supabase'

/**
 * The badges a finished lesson or a perfect quiz can award. Those earned together share one email.
 *
 * Capstone badges are awarded on submission, and "Comeback Kid" when a streak freeze is used.
 */
export const LESSON_COMPLETION_BADGE_KEYS = [
  'first_lesson',
  'module_complete',
  'curriculum_explorer',
  'pm_academy_graduate',
  'first_perfect_quiz',
  'quiz_master',
  'first_level_up',
  'xp_1000',
  'xp_5000',
  'streak_7',
  'streak_30',
  'portfolio_published',
] as const

/**
 * ISSUE-23: re-evaluates a learner's badges after an XP award, so XP-driven badges are granted
 * at the moment they are earned rather than on the next unrelated evaluation.
 *
 * Call inside after() from a route, for example `after(() => evaluateBadgesAfterXp(userId))`,
 * so the evaluation never delays or fails the learner's response. In lib code, await it.
 *
 * Never throws: a failed evaluation (client, query or award error) is logged with
 * logSystemError and swallowed. Badge awards are idempotent, so the next evaluation catches up.
 */
export async function evaluateBadgesAfterXp(userId: string): Promise<void> {
  await evaluateAndReport(userId, 'badges_evaluate_after_xp', 'Badge evaluation after XP award failed')
}

/**
 * ISSUE-23: awards the badges earned by studying (LESSON_COMPLETION_BADGE_KEYS).
 * Same contract as evaluateBadgesAfterXp: run it after the response, it never throws.
 */
export async function evaluateBadgesAfterLesson(userId: string): Promise<void> {
  await evaluateAndReport(userId, 'badges_evaluate_after_lesson', 'Badge evaluation after lesson completion failed', {
    onlyKeys: LESSON_COMPLETION_BADGE_KEYS,
  })
}

/** Awards "Comeback Kid". Call it only after a streak freeze has been spent and saved. */
export async function evaluateBadgesAfterStreakFreeze(userId: string): Promise<void> {
  await evaluateAndReport(userId, 'badges_evaluate_after_freeze', 'Badge evaluation after a streak freeze failed', {
    onlyKeys: ['streak_comeback'],
    usedStreakFreeze: true,
  })
}

async function evaluateAndReport(
  userId: string,
  operation: string,
  failureMessage: string,
  options?: AwardBadgesOptions
): Promise<void> {
  try {
    const supabase = createServiceRoleClient()
    await (options ? evaluateAndAwardBadges(supabase, userId, options) : evaluateAndAwardBadges(supabase, userId))
  } catch (err) {
    try {
      await logSystemError({
        severity: 'warning',
        category: 'system',
        operation,
        message: `${failureMessage}: ${err instanceof Error ? err.message : String(err)}`,
        userId,
      })
    } catch {
      // Logging is best effort; the helper must never throw.
    }
  }
}
