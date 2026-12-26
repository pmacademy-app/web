/**
 * Saves what each week added up to, for the admin panel, before the rows behind it are swept.
 *
 * Counts only: no name, address or id is written. A week runs Monday to Sunday in India time, as in
 * the panel. The current week is saved too and grows until it ends. Runs once a day from the cleanup
 * cron; running it again only writes the same numbers again.
 */
import { fetchAllRows, type PageResult } from '@/lib/db/pagination'
import { isMissingTable } from '@/lib/retention/sweep'
import type { createServiceRoleClient, Json } from '@/lib/supabase'

type Client = ReturnType<typeof createServiceRoleClient>

const DAY_MS = 86_400_000
const WEEK_MS = 7 * DAY_MS
const IST_OFFSET_MS = 5.5 * 3_600_000
/** Weeks filled in on the first run; study before that is in xp_events, so older ones are possible. */
const WEEKS_BACK = 12
/** Queue rows are swept after 30 days, so a week that started earlier can no longer be counted. */
const EMAIL_WEEKS = 4
const SAME_SITTING_MS = 3_600_000
/** XP that says nothing about studying. */
const NOT_STUDY = '(referral,user_reset,admin_reset)'
const FAILED_STATUSES = ['failed', 'dead_letter']

export function weekStartMs(at: number): number {
  const local = Math.floor((at + IST_OFFSET_MS) / DAY_MS)
  // Day 0 (1 January 1970) was a Thursday.
  return (local - ((local + 3) % 7)) * DAY_MS - IST_OFFSET_MS
}

export const weekKey = (startMs: number): string => new Date(startMs + IST_OFFSET_MS).toISOString().slice(0, 10)

export interface SentEmail {
  id: string
  user_id: string | null
  to_email: string
  template_key: string
  delivered_at: string
}

export interface EmailWeekTotals {
  delivered: number
  failed: number
  clicked: number
  clickedSignedInAlready: number
  clickedThenSignedIn: number
  clickedNeverSignedIn: number
  signedInNoStudy: number
  /** Delivered 3 days ago or more, so what follows can be judged. */
  judged3: number
  studied3: number
  studiedWithoutClick: number
  /** Delivered 14 days ago or more. */
  judged14: number
  studiedSecondWeek: number
  unsubscribed: number
}

const NOTHING: EmailWeekTotals = {
  delivered: 0, failed: 0, clicked: 0, clickedSignedInAlready: 0, clickedThenSignedIn: 0, clickedNeverSignedIn: 0,
  signedInNoStudy: 0, judged3: 0, studied3: 0, studiedWithoutClick: 0, judged14: 0, studiedSecondWeek: 0, unsubscribed: 0,
}

/** One row per week and email. */
export function emailWeeks(input: {
  sent: readonly SentEmail[]
  failed: ReadonlyArray<{ template_key: string; failed_at: string | null }>
  visits: ReadonlyArray<{ email_queue_id: string; signed_in_at: string | null; already_signed_in: boolean }>
  leavers: ReadonlyArray<{ email: string; suppressed_at: string }>
  study: ReadonlyMap<string, readonly number[]>
  now: number
}): Array<{ week: number; key: string; totals: EmailWeekTotals }> {
  const rows = new Map<string, { week: number; key: string; totals: EmailWeekTotals }>()
  const of = (at: number, key: string) => {
    const week = weekStartMs(at)
    const id = `${week} ${key}`
    if (!rows.has(id)) rows.set(id, { week, key, totals: { ...NOTHING } })
    return rows.get(id)!.totals
  }
  const visits = new Map(input.visits.map((visit) => [visit.email_queue_id, visit]))
  const byAddress = new Map<string, SentEmail[]>()

  for (const email of input.sent) {
    const at = Date.parse(email.delivered_at)
    const totals = of(at, email.template_key)
    const studied = (from: number, to: number) =>
      (input.study.get(email.user_id ?? '') ?? []).some((time) => time > from && time <= to)
    const visit = visits.get(email.id)
    const studiedSoon = studied(at + SAME_SITTING_MS, at + 3 * DAY_MS)

    totals.delivered += 1
    if (visit) {
      totals.clicked += 1
      if (!visit.signed_in_at) totals.clickedNeverSignedIn += 1
      else totals[visit.already_signed_in ? 'clickedSignedInAlready' : 'clickedThenSignedIn'] += 1
    }
    if (at + 3 * DAY_MS <= input.now) {
      totals.judged3 += 1
      if (studiedSoon) totals.studied3 += 1
      if (studiedSoon && !visit) totals.studiedWithoutClick += 1
      if (visit?.signed_in_at && !studiedSoon) totals.signedInNoStudy += 1
    }
    if (at + 14 * DAY_MS <= input.now) {
      totals.judged14 += 1
      if (studied(at + 7 * DAY_MS, at + 14 * DAY_MS)) totals.studiedSecondWeek += 1
    }
    const address = email.to_email.toLowerCase()
    byAddress.set(address, [...(byAddress.get(address) ?? []), email])
  }

  for (const { template_key, failed_at } of input.failed) if (failed_at) of(Date.parse(failed_at), template_key).failed += 1

  // Leaving counts for the last email delivered in the 3 days before it.
  for (const { email, suppressed_at } of input.leavers) {
    const at = Date.parse(suppressed_at)
    const last = (byAddress.get(email.toLowerCase()) ?? [])
      .filter((sent) => Date.parse(sent.delivered_at) <= at && Date.parse(sent.delivered_at) >= at - 3 * DAY_MS)
      .sort((a, b) => a.delivered_at.localeCompare(b.delivered_at))
      .pop()
    if (last) of(Date.parse(last.delivered_at), last.template_key).unsubscribed += 1
  }
  return [...rows.values()]
}

/** Left out for a week that began before visits were recorded: a zero would be saved for good. */
const FROM_VISITS = [
  'clicked', 'clickedSignedInAlready', 'clickedThenSignedIn', 'clickedNeverSignedIn', 'signedInNoStudy', 'studiedWithoutClick',
]

/** `active(n)` is who earned XP in the week that starts at n. */
export async function learnerWeek(
  week: number,
  users: ReadonlyArray<{ id: string; created_at: string }>,
  active: (week: number) => Promise<ReadonlySet<string>>
) {
  const [now, ...before] = await Promise.all([0, 1, 2, 3, 4].map((back) => active(week - back * WEEK_MS)))
  const signedUp = (from: number) =>
    users.filter((user) => Date.parse(user.created_at) >= from && Date.parse(user.created_at) < from + WEEK_MS)
  const cohort = signedUp(week - 4 * WEEK_MS)
  // Quiet for the four weeks before: only people who were already here then can be.
  const quiet = users.filter(
    (user) => Date.parse(user.created_at) < week - 4 * WEEK_MS && !before.some((ids) => ids.has(user.id))
  )
  return {
    active: now.size,
    activeWeekBefore: before[0].size,
    stayed: [...before[0]].filter((id) => now.has(id)).length,
    signups: signedUp(week).length,
    cohortSize: cohort.length,
    cohortActive: cohort.filter((user) => now.has(user.id)).length,
    quiet: quiet.length,
    returned: quiet.filter((user) => now.has(user.id)).length,
  }
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function studyWeek(
  study: ReadonlyArray<{ user_id: string; active_seconds: number }>,
  cards: ReadonlyArray<{ days_since: number; remembered: boolean }>
) {
  const seconds = new Map<string, number>()
  for (const row of study) seconds.set(row.user_id, (seconds.get(row.user_id) ?? 0) + row.active_seconds)
  const total = [...seconds.values()].reduce((sum, value) => sum + value, 0)
  // Cards come back after 6 days, then about 15 and 38: "a week" and "a month" are the nearest true groups.
  const week = cards.filter((card) => card.days_since >= 6 && card.days_since < 30)
  const month = cards.filter((card) => card.days_since >= 30)
  return {
    studyMinutes: Math.round(total / 60),
    studyLearners: seconds.size,
    medianMinutes: seconds.size ? Math.round(median([...seconds.values()]) / 60) : null,
    cardsWeek: week.length,
    cardsWeekRemembered: week.filter((card) => card.remembered).length,
    cardsMonth: month.length,
    cardsMonthRemembered: month.filter((card) => card.remembered).length,
  }
}

export type WeeklyTotalsResult = { status: 'saved'; rows: number } | { status: 'skipped'; reason: 'table_missing' }

/** Throws when a number cannot be read: a wrong total saved for good is worse than a late one. */
export async function saveWeeklyTotals(db: Client, now = new Date()): Promise<WeeklyTotalsResult> {
  const saved = await db.from('weekly_totals').select('week_start').eq('name', 'learning')
  if (saved.error) {
    if (isMissingTable(saved.error)) return { status: 'skipped', reason: 'table_missing' }
    throw new Error(saved.error.message)
  }
  const all = <T>(build: (from: number, to: number) => unknown) =>
    fetchAllRows<T>((from, to) => build(from, to) as PromiseLike<PageResult<T>>)
  const iso = (ms: number) => new Date(ms).toISOString()

  const thisWeek = weekStartMs(now.getTime())
  const have = new Set((saved.data ?? []).map((row) => row.week_start))
  // The week that just ended is done once more, in case the last run was before it ended.
  const weeks = Array.from({ length: WEEKS_BACK }, (_, back) => thisWeek - back * WEEK_MS).filter(
    (week, back) => back < 2 || !have.has(weekKey(week))
  )

  const activeSets = new Map<number, Promise<Set<string>>>()
  const active = (week: number) => {
    if (!activeSets.has(week)) {
      activeSets.set(
        week,
        all<{ user_id: string }>((from, to) =>
          // p_to is inclusive.
          db.rpc('admin_active_users', { p_from: iso(week), p_to: iso(week + WEEK_MS - 1) }).order('user_id').range(from, to)
        ).then((rows) => new Set(rows.map((row) => row.user_id)))
      )
    }
    return activeSets.get(week)!
  }

  const users = await all<{ id: string; created_at: string }>((from, to) =>
    db.from('users').select('id, created_at').order('id').range(from, to)
  )
  const rows: Array<{ week_start: string; name: string; totals: Json; updated_at: string }> = []
  const add = (week: number, name: string, totals: object) =>
    rows.push({ week_start: weekKey(week), name, totals: totals as Json, updated_at: now.toISOString() })

  for (const week of weeks) {
    const [from, to] = [iso(week), iso(week + WEEK_MS)]
    const [learners, lessons, capstones, study, cards] = await Promise.all([
      learnerWeek(week, users, active),
      all<{ user_id: string }>((a, b) =>
        db.from('user_lesson_progress').select('user_id').eq('status', 'completed').gte('quiz_score', 70)
          .gte('completed_at', from).lt('completed_at', to).order('user_id').order('lesson_id').range(a, b)
      ),
      all<{ user_id: string }>((a, b) =>
        db.from('capstone_submissions').select('user_id').neq('status', 'draft')
          .gte('submitted_at', from).lt('submitted_at', to).order('id').range(a, b)
      ),
      all<{ user_id: string; active_seconds: number }>((a, b) =>
        db.from('lesson_study').select('user_id, active_seconds')
          .gte('study_date', weekKey(week)).lt('study_date', weekKey(week + WEEK_MS)).order('id').range(a, b)
      ),
      all<{ days_since: number; remembered: boolean }>((a, b) =>
        db.from('flashcard_reviews').select('days_since, remembered')
          .gte('reviewed_at', from).lt('reviewed_at', to).order('id').range(a, b)
      ),
    ])
    add(week, 'learning', {
      ...learners,
      passed: new Set([...lessons, ...capstones].map((row) => row.user_id)).size,
      // Nothing recorded means not measured yet: a zero would be saved for good.
      ...(study.length + cards.length > 0 ? studyWeek(study, cards) : {}),
    })
  }

  const since = thisWeek - (EMAIL_WEEKS - 1) * WEEK_MS
  // Page views and email visits began together, and the first page view is kept for good.
  // Imported Google Analytics history predates email tracking, so it does not mark the start.
  const firstView = await db.from('page_views').select('view_date').neq('source', 'google_analytics')
    .order('view_date').limit(1).maybeSingle()
  if (firstView.error) throw new Error(firstView.error.message)
  const trackedFrom = firstView.data ? Date.parse(`${firstView.data.view_date}T00:00:00+05:30`) : Infinity
  const [sent, failed, visits, leavers, xp] = await Promise.all([
    all<SentEmail>((a, b) =>
      db.from('email_queue').select('id, user_id, to_email, template_key, delivered_at').eq('status', 'delivered')
        .gte('delivered_at', iso(since)).order('id').range(a, b)
    ),
    all<{ template_key: string; failed_at: string | null }>((a, b) =>
      db.from('email_queue').select('template_key, failed_at').in('status', FAILED_STATUSES)
        .gte('failed_at', iso(since)).order('id').range(a, b)
    ),
    all<{ email_queue_id: string; signed_in_at: string | null; already_signed_in: boolean }>((a, b) =>
      db.from('email_visits').select('email_queue_id, signed_in_at, already_signed_in')
        .gte('first_visit_at', iso(since)).order('email_queue_id').range(a, b)
    ),
    all<{ email: string; suppressed_at: string }>((a, b) =>
      db.from('email_suppressions').select('email, suppressed_at').in('reason', ['user_unsubscribe', 'spam_complaint'])
        .gte('suppressed_at', iso(since)).order('id').range(a, b)
    ),
    all<{ user_id: string | null; created_at: string }>((a, b) =>
      db.from('xp_events').select('user_id, created_at').not('source_type', 'in', NOT_STUDY)
        .gte('created_at', iso(since)).order('id').range(a, b)
    ),
  ])
  const study = new Map<string, number[]>()
  for (const { user_id, created_at } of xp) {
    if (user_id) study.set(user_id, [...(study.get(user_id) ?? []), Date.parse(created_at)])
  }
  for (const { week, key, totals } of emailWeeks({ sent, failed, visits, leavers, study, now: now.getTime() })) {
    add(week, `email:${key}`, week > trackedFrom ? totals : Object.fromEntries(Object.entries(totals).filter(([field]) => !FROM_VISITS.includes(field))))
  }

  const { error } = await db.from('weekly_totals').upsert(rows, { onConflict: 'week_start,name' })
  if (error) throw new Error(error.message)
  return { status: 'saved', rows: rows.length }
}
