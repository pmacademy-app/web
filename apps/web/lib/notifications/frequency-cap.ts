import { fetchAllRows } from '@/lib/db/pagination'
import { isWeeklyEmail } from '@/lib/growth/weekly-emails'
import { getDaysDifference, getLocalDateString } from '@/lib/streaks/streaks'
import type { createServiceRoleClient } from '@/lib/supabase'
import { laneFor } from './email-lanes'
import { resolveLearnerTimezone } from './timezone'

/**
 * How much regular email one learner may get: 1 a day and 3 in 7 local days, and 1 in
 * 7 days once quiet for 30 days or more. Important mail does not count.
 */

const PER_DAY = 1
const PER_WEEK = 3
const PER_WEEK_QUIET = 1
const QUIET_AFTER_DAYS = 30
/** Covers the 7 local days plus emails that waited a week before they went out. */
const HISTORY_DAYS = 16
const DAY_MS = 24 * 60 * 60 * 1000
const WAITING = ['pending', 'processing', 'retrying']

export interface RegularEmailRow {
  id: string
  template_key: string
  broadcast_id: string | null
  status: string
  delivered_at: string | null
  idempotency_key: string | null
}

export interface LearnerEmailHistory {
  /** Where the learner's days start and end (resolveLearnerTimezone). */
  timezone: string
  /** Raw `users.timezone`: the zone `lastStudyDate` was written in. */
  studyTimezone: string
  lastStudyDate: string | null
  signedUpAt: string | null
  /** Regular emails only, waiting or delivered. */
  emails: RegularEmailRow[]
}

export function isQuietLearner(history: LearnerEmailHistory, now: Date = new Date()): boolean {
  const since =
    history.lastStudyDate ??
    (history.signedUpAt ? getLocalDateString(history.studyTimezone, new Date(history.signedUpAt)) : null)
  return since !== null && getDaysDifference(since, getLocalDateString(history.studyTimezone, now)) >= QUIET_AFTER_DAYS
}

/**
 * Whether one more regular email would be over the learner's limit.
 *
 * At queue time and for batch jobs, waiting emails count as today (broadcasts and the weekly emails,
 * which may wait for days, never do). At send time pass `deliveredOnly` with the row's own
 * id, and `handledToday` when this run is already sending that learner an email.
 */
export function isFrequencyCapped(
  history: LearnerEmailHistory,
  now: Date = new Date(),
  options: { deliveredOnly?: boolean; excludeId?: string; handledToday?: boolean; keepFree?: number } = {}
): boolean {
  const today = getLocalDateString(history.timezone, now)
  let day = options.handledToday ? 1 : 0
  let week = day
  for (const email of history.emails) {
    if (email.id === options.excludeId) continue
    let age: number
    if (email.status === 'delivered') {
      if (!email.delivered_at) continue
      age = getDaysDifference(getLocalDateString(history.timezone, new Date(email.delivered_at)), today)
    } else {
      if (options.deliveredOnly || !WAITING.includes(email.status)) continue
      if (email.broadcast_id || isWeeklyEmail(email.template_key)) continue
      age = 0
    }
    if (age <= 0) day++
    if (age < 7) week++
  }
  const perWeek = isQuietLearner(history, now) ? PER_WEEK_QUIET : PER_WEEK
  return day >= PER_DAY || week >= perWeek - (options.keepFree ?? 0)
}

/**
 * Whether a daily reminder now would leave no room for the learner's next weekly recap.
 * Without this, three reminders a week would get every recap refused.
 */
export function wouldBlockRecap(history: LearnerEmailHistory, now: Date = new Date()): boolean {
  const emails = history.emails.filter((email) => email.template_key !== 'learning.weekly_recap')
  return isFrequencyCapped({ ...history, emails }, now, { keepFree: 1 })
}

/**
 * The histories of these learners, keyed by user id, with every id present. Throws when
 * anything cannot be read, so callers fail closed.
 */
export async function loadFrequencyHistory(
  supabase: ReturnType<typeof createServiceRoleClient>,
  userIds: string[],
  now: Date = new Date()
): Promise<Map<string, LearnerEmailHistory>> {
  const histories = new Map<string, LearnerEmailHistory>()
  const ids = [...new Set(userIds)]
  const since = new Date(now.getTime() - HISTORY_DAYS * DAY_MS).toISOString()

  // In slices of 100: a longer `.in()` list does not fit in the request URL.
  for (let start = 0; start < ids.length; start += 100) {
    const slice = ids.slice(start, start + 100)
    const [users, preferences, emails] = await Promise.all([
      supabase.from('users').select('id, timezone, last_streak_date, created_at').in('id', slice),
      supabase.from('user_notification_preferences').select('user_id, timezone').in('user_id', slice),
      fetchAllRows((from, to) =>
        supabase
          .from('email_queue')
          .select('id, user_id, template_key, priority, broadcast_id, status, delivered_at, idempotency_key')
          .in('user_id', slice)
          .in('status', [...WAITING, 'delivered'])
          .gte('created_at', since)
          .order('id')
          .range(from, to)
      ),
    ])
    if (users.error) throw new Error(users.error.message)
    if (preferences.error) throw new Error(preferences.error.message)

    for (const id of slice) {
      const user = users.data?.find((row) => row.id === id)
      const preference = preferences.data?.find((row) => row.user_id === id)
      histories.set(id, {
        timezone: resolveLearnerTimezone(user?.timezone, preference?.timezone),
        studyTimezone: user?.timezone || 'UTC',
        lastStudyDate: user?.last_streak_date ?? null,
        signedUpAt: user?.created_at ?? null,
        emails: [],
      })
    }
    for (const row of emails) {
      const regular =
        laneFor({ templateKey: row.template_key, priority: row.priority, broadcastId: row.broadcast_id }) === 'marketing'
      if (regular && row.user_id) histories.get(row.user_id)?.emails.push(row)
    }
  }
  return histories
}
