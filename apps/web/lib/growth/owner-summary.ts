/**
 * The owner's once-a-day summary email, called by the hourly lifecycle cron.
 *
 * Numbers only: no learner name, address or message text is ever selected. The "waiting",
 * failed email and error filters repeat the admin console's (lib/admin/ops-signals.ts in the
 * admin repo) so the two agree. A number that cannot be read is null, never 0.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import type { OwnerDailySummaryProps, SummaryNumber } from '@/emails/templates/admin/OwnerDailySummary'
import { renderEmailTemplate } from '@/emails'
import { adminSiteUrlFor } from '@/lib/admin-site'
import { fetchAllRows, type PageResult } from '@/lib/db/pagination'
import { healthAlerts } from '@/lib/growth/health-alerts'
import { sendGovernedEmail, type GovernedEmailBlockReason } from '@/lib/email-governance'
import { CRON_JOB_DEFINITIONS, evaluateHeartbeat, readCronHeartbeats } from '@/lib/monitoring/cron-heartbeat'
import { IGNORED_FINGERPRINTS_SETTING_KEY } from '@/lib/monitoring/logger'
import { EmailAutomationsService } from '@/lib/notifications/automations/service'
import { laneFor, providerDailyLimit } from '@/lib/notifications/email-lanes'
import { createServiceRoleClient } from '@/lib/supabase'

const SWITCH_KEY = 'owner.daily_summary'
const DAY_MS = 86_400_000
const IST_OFFSET_MS = 5.5 * 3_600_000
/** 03:00 to 06:59 UTC: the 03:30 run is 9:00 AM IST, the later hours only catch up. */
const FIRST_HOUR_UTC = 3
const LAST_HOUR_UTC = 6

export type OwnerSummaryResult =
  | { status: 'sent' }
  | {
      status: 'skipped'
      reason:
        | 'outside_hours'
        | 'no_recipient'
        | 'switched_off'
        | 'global_pause'
        | 'email_disabled'
        | 'already_sent'
        | 'nothing_waiting'
        | 'out_of_time'
    }
  | { status: 'failed'; reason: GovernedEmailBlockReason | 'send_failed' | 'error' }

const skipped = (reason: Extract<OwnerSummaryResult, { status: 'skipped' }>['reason']): OwnerSummaryResult => ({
  status: 'skipped',
  reason,
})

async function read<T>(label: string, run: () => PromiseLike<T>): Promise<T | null> {
  try {
    return await run()
  } catch (err) {
    console.warn(`[owner-summary] could not read ${label}:`, err instanceof Error ? err.message : String(err))
    return null
  }
}

async function countOrThrow(
  query: PromiseLike<{ count: number | null; error: { message?: string } | null }>
): Promise<number> {
  const { count, error } = await query
  if (error) throw new Error(error.message || 'count failed')
  if (count === null) throw new Error('no count returned')
  return count
}

function fetchRows<T>(build: (from: number, to: number) => unknown): Promise<T[]> {
  return fetchAllRows<T>((from, to) => build(from, to) as PromiseLike<PageResult<T>>)
}

const head = { count: 'exact', head: true } as const
const count = (label: string, query: Parameters<typeof countOrThrow>[0]) => read(label, () => countOrThrow(query))

/** What happened from `fromMs` up to `toMs`. */
async function readPeriod(db: SupabaseClient, fromMs: number, toMs: number) {
  const from = new Date(fromMs).toISOString()
  const to = new Date(toMs).toISOString()

  const firstLessons = read('first lessons', async () => {
    const rows = await fetchRows<{ user_id: string }>((a, b) =>
      db
        .from('user_lesson_progress')
        .select('user_id')
        .eq('status', 'completed')
        .gte('completed_at', from)
        .lt('completed_at', to)
        .order('user_id')
        .order('lesson_id')
        .range(a, b)
    )
    const ids = [...new Set(rows.map((row) => row.user_id))]
    const earlier = new Set<string>()
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200)
      const before = await fetchRows<{ user_id: string }>((a, b) =>
        db
          .from('user_lesson_progress')
          .select('user_id')
          .eq('status', 'completed')
          .lt('completed_at', from)
          .in('user_id', chunk)
          .order('user_id')
          .order('lesson_id')
          .range(a, b)
      )
      for (const row of before) earlier.add(row.user_id)
    }
    return ids.length - earlier.size
  })

  const activeLearners = read('active learners', async () => {
    const rows = await fetchRows((a, b) =>
      db
        // p_to is inclusive.
        .rpc('admin_active_users', { p_from: from, p_to: new Date(toMs - 1).toISOString() })
        .order('user_id')
        .range(a, b)
    )
    return rows.length
  })

  // Queued mail, split by lane.
  const queued = read('delivered emails', () =>
    fetchRows<{ template_key: string; priority: number | null }>((a, b) =>
      db
        .from('email_queue')
        .select('template_key, priority')
        .eq('status', 'delivered')
        .gte('delivered_at', from)
        .lt('delivered_at', to)
        .order('id')
        .range(a, b)
    )
  )
  // Direct sends (auth, contact) never touch the queue and are all important.
  const direct = count(
    'direct emails',
    db.from('email_send_ledger').select('idempotency_key', head).eq('status', 'sent').gte('created_at', from).lt('created_at', to)
  )

  const [signups, firstLessonsDone, lessons, active, rows, sentDirect] = await Promise.all([
    count('signups', db.from('users').select('id', head).gte('created_at', from).lt('created_at', to)),
    firstLessons,
    count(
      'lessons',
      db.from('user_lesson_progress').select('user_id', head).eq('status', 'completed').gte('completed_at', from).lt('completed_at', to)
    ),
    activeLearners,
    queued,
    direct,
  ])
  const regular: SummaryNumber =
    rows && rows.filter((row) => laneFor({ templateKey: row.template_key, priority: row.priority }) === 'marketing').length
  const important: SummaryNumber = rows && sentDirect !== null ? rows.length - regular! + sentDirect : null
  return [
    { label: 'Signups', value: signups },
    { label: 'First lessons finished', value: firstLessonsDone },
    { label: 'Lessons finished', value: lessons },
    { label: 'Active learners', value: active },
    { label: 'Regular emails sent', value: regular },
    { label: 'Important emails sent', value: important },
  ]
}

/** Mondays: the last 7 days next to the 7 before. */
async function readWeek(db: SupabaseClient, todayStart: number): Promise<OwnerDailySummaryProps['week']> {
  const [thisWeek, lastWeek] = await Promise.all([
    readPeriod(db, todayStart - 7 * DAY_MS, todayStart),
    readPeriod(db, todayStart - 14 * DAY_MS, todayStart - 7 * DAY_MS),
  ])
  return thisWeek.map(({ label, value }, i) => ({ label, thisWeek: value, lastWeek: lastWeek[i].value }))
}

/** The numbers behind the growth and email alerts. Same reads as the panel's bell. */
async function readHealth(db: SupabaseClient, now: Date) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()
  const lessons = (from: string, to: string) =>
    count(
      'lessons for alerts',
      db.from('user_lesson_progress').select('user_id', head).eq('status', 'completed').gte('completed_at', from).lt('completed_at', to)
    )
  const optOuts = (from: string, to: string) =>
    count(
      'unsubscribes',
      db
        .from('email_suppressions')
        .select('id', head)
        .in('reason', ['user_unsubscribe', 'spam_complaint'])
        .gte('suppressed_at', from)
        .lt('suppressed_at', to)
    )
  const sendsLeft = read('email allowance', async () => {
    const days = [now.toISOString().slice(0, 10), ago(1).slice(0, 10)]
    const { data, error } = await db.from('email_provider_quota').select('provider, quota_day, sent_count, exhausted_at').in('quota_day', days)
    if (error) throw new Error(error.message)
    const left = days.map((day) =>
      (['brevo', 'resend'] as const).reduce((sum, provider) => {
        const row = (data ?? []).find((r) => r.quota_day === day && r.provider === provider)
        // A service that said "no credit left" has none, whatever was counted.
        return sum + (row?.exhausted_at ? 0 : Math.max(0, providerDailyLimit(provider) - (row?.sent_count ?? 0)))
      }, 0)
    )
    return Math.min(...left)
  })

  const [signupsLast3Days, week, before, out, outBefore, left] = await Promise.all([
    count('signups for alerts', db.from('users').select('id', head).gte('created_at', ago(3))),
    lessons(ago(7), now.toISOString()),
    lessons(ago(14), ago(7)),
    optOuts(ago(7), now.toISOString()),
    optOuts(ago(14), ago(7)),
    sendsLeft,
  ])
  return { signupsLast3Days, lessons: week, lessonsBefore: before, optOuts: out, optOutsBefore: outBefore, sendsLeft: left }
}

async function buildSummary(db: SupabaseClient, now: Date): Promise<OwnerDailySummaryProps & { quiet: boolean }> {
  const istNow = now.getTime() + IST_OFFSET_MS
  const todayStart = istNow - (istNow % DAY_MS) - IST_OFFSET_MS
  const isMonday = new Date(istNow).getUTCDay() === 1
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS).toISOString()

  const withStatus = (table: string, status: string) =>
    count(table, db.from(table).select('id', head).eq('status', status))

  // Not a `head` request: a missing table answers one with an empty 404 that reads as no error.
  const fellowRequests = read('fellow_requests', async () => {
    const result = await db.from('fellow_requests').select('id', { count: 'exact' }).eq('status', 'pending').limit(1)
    const code = result.error?.code
    if (code === '42P01' || code === 'PGRST205') return 0
    return countOrThrow(Promise.resolve(result))
  })

  const errorGroups = read('errors', async () => {
    const [setting, rows] = await Promise.all([
      db.from('system_settings').select('value').eq('key', IGNORED_FINGERPRINTS_SETTING_KEY).maybeSingle(),
      fetchRows<{ fingerprint: string }>((a, b) =>
        db
          .from('system_errors')
          .select('fingerprint')
          .eq('status', 'new')
          .in('severity', ['error', 'critical'])
          .gte('updated_at', weekAgo)
          .order('id')
          .range(a, b)
      ),
    ])
    if (setting.error) throw new Error(setting.error.message)
    const value: unknown = setting.data?.value
    const ignored = new Set<unknown>(Array.isArray(value) ? value : [])
    return new Set(rows.map((row) => row.fingerprint).filter((fp) => !ignored.has(fp))).size
  })

  const lateJobs = read('cron heartbeats', async () => {
    const beats = await readCronHeartbeats(db as unknown as ReturnType<typeof createServiceRoleClient>)
    return CRON_JOB_DEFINITIONS.filter(
      (job) => evaluateHeartbeat(beats.get(job.job) ?? null, job.intervalMinutes, now).state === 'stale'
    ).map((job) => job.name)
  })

  const [capstones, fellows, messages, feedback, testimonials, yesterday, week, failed, errors, late, health] =
    await Promise.all([
      withStatus('capstone_submissions', 'submitted'),
      fellowRequests,
      withStatus('contact_messages', 'new'),
      withStatus('user_feedback', 'new'),
      withStatus('testimonials', 'pending'),
      readPeriod(db, todayStart - DAY_MS, todayStart),
      isMonday ? readWeek(db, todayStart) : undefined,
      count(
        'failed emails',
        db.from('email_queue').select('id', head).in('status', ['failed', 'dead_letter']).gte('failed_at', weekAgo)
      ),
      errorGroups,
      lateJobs,
      readHealth(db, now),
    ])

  const url = (path: string) => adminSiteUrlFor(path) ?? undefined
  const needsYou = [
    { label: 'Capstones to review', count: capstones, url: url('/admin/moderation?tab=capstones') },
    { label: 'Fellow requests', count: fellows, url: url('/admin/moderation?tab=fellow-requests') },
    { label: 'New contact messages', count: messages, url: url('/admin/communications?tab=contact') },
    { label: 'New feedback', count: feedback, url: url('/admin/moderation?tab=feedback') },
    { label: 'Testimonials to review', count: testimonials, url: url('/admin/moderation?tab=testimonials') },
  ]

  const problems: NonNullable<OwnerDailySummaryProps['problems']> = []
  const problem = (label: string, value: SummaryNumber, path: string) => {
    if (value !== 0) problems.push({ message: `${label}: ${value ?? 'could not be read'}`, url: url(path) })
  }
  problem('Failed emails, last 7 days', failed, '/admin/communications?tab=queue&status=failed')
  problem('New error groups, last 7 days', errors, '/admin/system?tab=alerts')
  if (late === null) problem('Scheduled jobs', null, '/admin/system')
  for (const name of late ?? []) problems.push({ message: `${name} has not run on time`, url: url('/admin/system') })

  const alertPaths = {
    noSignups: '/admin/analytics?tab=growth',
    lessonsDown: '/admin/analytics?tab=learning',
    optOutsUp: '/admin/communications?tab=automations',
    lowReserve: '/admin/communications',
  }
  for (const { key, message } of healthAlerts(health)) problems.push({ message, url: url(alertPaths[key]) })
  if (Object.values(health).includes(null)) problems.push({ message: 'Growth and email alerts: could not be read' })

  return {
    date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(now),
    needsYou,
    yesterday,
    week,
    problems,
    adminUrl: url('/admin'),
    // Monday always goes out: it carries the week.
    quiet: !isMonday && needsYou.every((item) => item.count === 0) && problems.length === 0,
  }
}

/** Resolves to null when `deadlineMs` (epoch ms) passes first. */
async function beforeDeadline<T>(work: Promise<T>, deadlineMs: number | undefined): Promise<T | null> {
  if (deadlineMs === undefined) return work
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), Math.max(0, deadlineMs - Date.now()))
  })
  try {
    return await Promise.race([work, late])
  } finally {
    clearTimeout(timer)
  }
}

/** Sends today's summary if it is due. Never throws. */
export async function sendOwnerSummary({
  now,
  deadlineMs,
}: {
  now: Date
  /** Epoch ms after which the summary is not built; the next hour tries again. */
  deadlineMs?: number
}): Promise<OwnerSummaryResult> {
  try {
    const hour = now.getUTCHours()
    if (hour < FIRST_HOUR_UTC || hour > LAST_HOUR_UTC) return skipped('outside_hours')
    const to = z.email().safeParse(process.env.OWNER_SUMMARY_EMAIL?.trim())
    if (!to.success) return skipped('no_recipient')
    if (deadlineMs !== undefined && Date.now() >= deadlineMs) return skipped('out_of_time')

    // Throws when unreadable, so a pause is never missed.
    const switches = await EmailAutomationsService.readSwitches()
    if (switches.globalPause) return skipped('global_pause')
    if (!switches.automations.some((a) => a.key === SWITCH_KEY && a.enabled)) return skipped('switched_off')

    // Untyped: several of these tables and functions are not in the generated types.
    const db = createServiceRoleClient() as unknown as SupabaseClient
    const key = `owner-summary:${new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10)}`
    const ledger = await db.from('email_send_ledger').select('status').eq('idempotency_key', key).maybeSingle()
    if (ledger.error) throw new Error(ledger.error.message)
    // A failed key can be claimed again.
    if (ledger.data && ledger.data.status !== 'failed') return skipped('already_sent')

    const summary = await beforeDeadline(buildSummary(db, now), deadlineMs)
    if (!summary) return skipped('out_of_time')
    const { quiet, ...props } = summary
    if (quiet) return skipped('nothing_waiting')

    const email = await renderEmailTemplate(SWITCH_KEY, { ...props })
    const result = await sendGovernedEmail({ purpose: SWITCH_KEY, to: to.data, ...email, idempotencyKey: key })
    if (result.sent) return { status: 'sent' }
    if (result.blocked === 'duplicate') return skipped('already_sent')
    if (result.blocked === 'global_pause' || result.blocked === 'email_disabled') return skipped(result.blocked)
    return { status: 'failed', reason: result.blocked ?? 'send_failed' }
  } catch (err) {
    console.warn('[owner-summary] failed:', err instanceof Error ? err.message : String(err))
    return { status: 'failed', reason: 'error' }
  }
}
