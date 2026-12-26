import { EmailAutomationsService } from '@/lib/notifications/automations/service'
import { getBatchUserNotificationPreferences, isChannelEnabledByPreferences } from '@/lib/notifications/preferences/defaults'
import { isFrequencyCapped, loadFrequencyHistory, type LearnerEmailHistory } from '@/lib/notifications/frequency-cap'
import { isEveningHour, localDayStart } from '@/lib/notifications/lifecycle/evening'
import { readRunCursor, writeRunCursor } from '@/lib/notifications/run-cursor'
import { getUserLocalTime, resolveLearnerTimezone } from '@/lib/notifications/timezone'
import { enqueueNotificationItem } from '@/lib/notifications/queue/processor'
import { isLifecycleHoldout } from '@/lib/notifications/lifecycle/holdout'
import {
  LIFECYCLE_SEQUENCE_KEYS,
  matchLifecycleSequences,
  qualifiesFreezeUsed,
  qualifiesStreakAtRisk,
  STREAK_BROKEN_QUIET_MIN_DAYS,
  type LifecycleSequenceKey,
  type LifecycleUserSnapshot,
} from '@/lib/notifications/lifecycle/segments'
import { createServiceRoleClient } from '@/lib/supabase'
import { isWeeklyEmail } from '@/lib/growth/weekly-emails'
import { runProofNudgesForPage, type NudgeCandidate } from '@/lib/growth/proof-nudges-run'
import type { ProofNudgeKey } from '@/lib/growth/proof-nudges'
import { loadProofStates } from '@/lib/growth/proof-state-db'
import { fetchAllRows } from '@/lib/db/pagination'
import { selectProofNextStep } from '@/lib/growth/proof-state'
import { getLocalDateString, getStreakStatusSummary } from '@/lib/streaks/streaks'
import { findQueuedIdempotencyKeys, findSuppressedEmails, isInSendWindow, shiftLocalDate } from '@/lib/notifications/send-window'
import { appOrigin } from '@/lib/hosts'
import { loadFollowUps, nextLessonLink, type FollowUp, type FollowUpRun, type ProgressRow } from '@/lib/growth/follow-ups'
import { createInAppNotification } from '@/lib/notifications/in-app/service'
import { evaluateWeeklyGoalNudge } from '@/lib/growth/weekly-goal-nudge'

/** Keyset pagination batch size for lifecycle processing (mirrors T3 crons). */
const BATCH_SIZE = 100
/** Safety bound on total pages processed per run. */
const MAX_PAGES = 50
/** Maximum execution duration per run to respect serverless deadlines (50s). */
export const MAX_EXECUTION_MS = 50_000
/** Emails queued at the same time. */
const ENQUEUE_GROUP = 10
/** Refusals that mean "try again later", so no proof nudge takes the email's place. */
const RETRY_LATER = ['duplicate', 'frequency_capped', 'check_failed', 'insert_failed']

const EVENING_KEYS: LifecycleSequenceKey[] = ['lifecycle.streak_at_risk', 'lifecycle.freeze_used']
/** Follow-ups about something the learner may do before the email gets its turn. */
const EXPIRING_FOLLOW_UPS: LifecycleSequenceKey[] = [
  'lifecycle.lesson_below_70',
  'lifecycle.capstone_draft',
  'lifecycle.capstone_changes',
  'lifecycle.next_module',
]

/** Who started the run; it names the run in error logs so a preview failure is not read as the cron. */
export type LifecycleRunSource = 'cron' | 'admin_preview'

export interface LifecycleRunOptions {
  /** Who started the run: the hourly cron route or the admin dry-run preview. */
  source: LifecycleRunSource
  /** Count who would be emailed or nudged, and write nothing at all. */
  dryRun: boolean
  /** Bypass the per-user local send window. */
  force: boolean
  /** Clock for segment resolution, local-hour gating and nudges. Defaults to the current time. */
  now?: Date
  /** Epoch ms after which no new work starts. Defaults to 50 s from now. */
  deadlineMs?: number
}

export interface LifecycleRunResult {
  /** The global pause short-circuited the run; every count is zero. */
  paused: boolean
  dryRun: boolean
  lifecycleQueued: number
  /** A dry run counts switched-off keys here too: who a switch-on would reach. */
  queuedBySequence: Record<LifecycleSequenceKey, number>
  heldOut: number
  skippedTimezone: number
  skippedNoSegment: number
  /** Due this run but already queued by an earlier run (same idempotency key). */
  skippedAlreadyQueued: number
  /** Left out silently because they already had their share of email (frequency-cap.ts). */
  skippedFrequencyCapped: number
  /** Matched a sequence but unsubscribed, bounced or opted out of learning email. */
  skippedUnreachable: number
  /** Lifecycle and nudge emails that are switched off. */
  switchedOff: string[]
  /** False when the deadline or page limit stopped the run before the last learner. */
  complete: boolean
  /**
   * Pages of learners skipped entirely (no lifecycle email, no holdout, no nudge) because their
   * progress, preferences or email history could not be read. Also counted in `proofNudges.pagesSkipped`, which
   * additionally counts pages where only the nudges could not be evaluated.
   */
  pagesSkipped: number
  proofNudges: {
    sent: Record<ProofNudgeKey, number>
    heldOut: number
    pagesSkipped: number
  }
}

function emptyResult(dryRun: boolean, paused: boolean): LifecycleRunResult {
  return {
    paused,
    dryRun,
    lifecycleQueued: 0,
    queuedBySequence: Object.fromEntries(LIFECYCLE_SEQUENCE_KEYS.map((key) => [key, 0])) as Record<LifecycleSequenceKey, number>,
    heldOut: 0,
    skippedTimezone: 0,
    skippedNoSegment: 0,
    skippedAlreadyQueued: 0,
    skippedFrequencyCapped: 0,
    skippedUnreachable: 0,
    switchedOff: [],
    complete: true,
    pagesSkipped: 0,
    proofNudges: {
      sent: { 'nudge.portfolio_ready': 0, 'nudge.fellow_eligible': 0 },
      heldOut: 0,
      pagesSkipped: 0,
    },
  }
}

/**
 * Idempotency key for one lifecycle email (ENG-01).
 *
 * The send window is level-triggered (preferred local hour until 22:00), so a learner can be
 * evaluated on two local dates inside one segment window. A per-local-date key would then send
 * the same sequence twice, so the signup-age sequences are keyed per learner (each can only
 * happen once per account). Streak-broken is keyed by day 3 of the lapse (the date
 * older runs used, so nobody gets it twice) and the evening emails by their evening, so both can
 * recur. The other follow-ups key themselves (follow-ups.ts).
 */
export function lifecycleIdempotencyKey(sequenceKey: LifecycleSequenceKey, userId: string, localDate: string): string {
  return sequenceKey === 'lifecycle.streak_broken' || EVENING_KEYS.includes(sequenceKey)
    ? `${sequenceKey}-${userId}-${localDate}`
    : `${sequenceKey}-${userId}`
}

/**
 * Keys an earlier run may have used for the same email: the pre-ENG-01 per-local-date D+1/D+3
 * keys for today and yesterday, so the key change cannot resend in the days it deploys.
 */
function legacyLifecycleKeys(sequenceKey: LifecycleSequenceKey, userId: string, localDate: string): string[] {
  if (sequenceKey !== 'lifecycle.d1_never_started' && sequenceKey !== 'lifecycle.d3_started_not_finished') return []
  return [`${sequenceKey}-${userId}-${localDate}`, `${sequenceKey}-${userId}-${shiftLocalDate(localDate, -1)}`]
}

/**
 * Phase 1.5 — Lifecycle reactivation run (shared by the cron and the admin dry-run preview).
 *
 * Evaluates every user against the lifecycle sequences (segments.ts, follow-ups.ts), gives each at most one
 * (the first that is switched on and not already used) and enqueues its
 * email through the standard notification pipeline (`enqueueNotificationItem`) so that
 * feature flags, per-template automation toggles, the global pause, suppression /
 * unsubscribe, preference resolution, daily quota, and idempotency all apply unchanged.
 * Learners who get no lifecycle email this run are then evaluated for a proof nudge. Learners
 * over their email limit are left out before anything is written. Two in-app notes, which are
 * not email, go from here too: the streak freeze note and the weekly goal nudge.
 *
 * With `dryRun` nothing is written: no email, no in-app, no holdout record, no cursor. Counts
 * cover learners inside their send window (add `force` to count everyone, evening email too).
 *
 * Never throws for a data failure: a query error or exception stops the run, is logged,
 * and the counts gathered so far are returned.
 */
export async function runLifecycle({ source, dryRun, force, now, deadlineMs }: LifecycleRunOptions): Promise<LifecycleRunResult> {
  // The cron keeps its historical operation names and message prefix, so existing alerts match.
  const logOperation = (suffix: string) => (source === 'cron' ? `cron_lifecycle_${suffix}` : `admin_lifecycle_preview_${suffix}`)
  const logOrigin = source === 'cron' ? '/api/cron/lifecycle' : '/api/admin/automations/lifecycle-preview (dry run)'
  const logPrefix = source === 'cron' ? '[cron/lifecycle]' : '[admin/lifecycle-preview]'

  // Global pause short-circuits the whole run (per-template toggles are still enforced
  // by enqueueNotificationItem for finer control).
  if (await EmailAutomationsService.isGlobalPauseActive()) return emptyResult(dryRun, true)

  const result = emptyResult(dryRun, false)
  const siteOrigin = appOrigin()
  const supabase = createServiceRoleClient()
  const nowUtc = now ?? new Date()
  // The proof-nudge automation toggles, read on first use and shared by every page of this run.
  const nudgeToggles = new Map<ProofNudgeKey, boolean>()
  const followUpRun: FollowUpRun = {}

  const deadline = deadlineMs ?? Date.now() + MAX_EXECUTION_MS
  // A dry run counts from the first learner; a real run carries on where the last one stopped.
  // shortcut: one pass an hour. Once a pass no longer fits in one run, the 2 hour evening window
  // can be missed, and the evening email then needs its own cursor.
  let lastSeenId: string | null = dryRun ? null : await readRunCursor(supabase, 'lifecycle')
  let reachedEnd = false

  try {
    const enabled = new Map<LifecycleSequenceKey, boolean>(
      await Promise.all(
        LIFECYCLE_SEQUENCE_KEYS.map(async (key) => [key, await EmailAutomationsService.isAutomationEnabled(key)] as const)
      )
    )
    result.switchedOff = LIFECYCLE_SEQUENCE_KEYS.filter((key) => !enabled.get(key))

    for (let page = 0; page < MAX_PAGES; page++) {
      if (Date.now() >= deadline) {
        console.warn(`${logPrefix} Reached execution deadline, stopping pagination`)
        break
      }

      let queryBuilder = supabase
        .from('users')
        .select('id, email, name, created_at, current_streak, longest_streak, streak_freezes_available, last_streak_date, timezone, username')
        .not('email', 'is', null)

      if (lastSeenId) {
        queryBuilder = queryBuilder.gt('id', lastSeenId)
      }

      const { data: rawUsers, error: queryErr } = await queryBuilder
        .order('id', { ascending: true })
        .limit(BATCH_SIZE)

      if (queryErr) {
        const { logSystemError } = await import('@/lib/monitoring/logger')
        await logSystemError({
          severity: 'error',
          category: 'cron',
          operation: logOperation('query'),
          message: `Database query failure in ${logOrigin}: ${queryErr.message}`,
        })
        break
      }

      const users = (rawUsers || []) as Array<{
        id: string
        email: string
        name?: string
        created_at: string
        current_streak?: number
        longest_streak?: number
        streak_freezes_available?: number
        last_streak_date?: string | null
        timezone?: string | null
        username?: string | null
      }>
      if (users.length === 0) {
        reachedEnd = true
        break
      }

      const userIds = users.map((u) => u.id)

      // Batch-resolve, for this page only: notification preferences, and the two
      // learning-progress signals the segments need (has any progress row; has a
      // completed lesson). Two lightweight queries per page — no N+1. The progress read is
      // paged in a stable order (fetchAllRows): a page of learners can own more rows than one
      // response holds (1000), and a cut-off read would make the late ones look never started.
      const [prefRead, progressRes] = await Promise.all([
        // Strict: a failed read must not stand in as "everyone opted in" (see the skip below).
        getBatchUserNotificationPreferences(supabase, userIds, { strict: true }).then(
          (map) => ({ map, error: null }),
          (error: unknown) => ({ map: null, error }),
        ),
        fetchAllRows<ProgressRow>((lo, hi) =>
          supabase
            .from('user_lesson_progress')
            .select('user_id, lesson_id, status, quiz_attempts, completed_at')
            .in('user_id', userIds)
            .order('user_id')
            .order('lesson_id')
            .range(lo, hi)
        ).then(
          (data) => ({ data, error: null as unknown }),
          (error: unknown) => ({ data: [] as ProgressRow[], error }),
        ),
      ])

      // Without the progress rows everyone here would look never started and get the D+1
      // email, so a failed read skips the page (lifecycle and nudges) until the next run.
      if (progressRes.error) {
        result.pagesSkipped++
        result.proofNudges.pagesSkipped++
        const { logSystemError } = await import('@/lib/monitoring/logger')
        const reason = progressRes.error instanceof Error ? progressRes.error.message : String(progressRes.error)
        await logSystemError({
          severity: 'error',
          category: 'cron',
          operation: logOperation('progress_query'),
          message: `Learning progress read failed in ${logOrigin}; page skipped: ${reason}`,
        })
        lastSeenId = users[users.length - 1].id
        if (users.length < BATCH_SIZE) {
          reachedEnd = true
          break
        }
        continue
      }

      // Same for the preferences: with defaults standing in, a learner who opted out would be
      // emailed and nudged, so a failed read also skips the page until the next run.
      if (!prefRead.map) {
        result.pagesSkipped++
        result.proofNudges.pagesSkipped++
        const { logSystemError } = await import('@/lib/monitoring/logger')
        const reason = prefRead.error instanceof Error ? prefRead.error.message : String(prefRead.error)
        await logSystemError({
          severity: 'error',
          category: 'cron',
          operation: logOperation('preferences_query'),
          message: `Notification preferences read failed in ${logOrigin}; page skipped: ${reason}`,
        })
        lastSeenId = users[users.length - 1].id
        if (users.length < BATCH_SIZE) {
          reachedEnd = true
          break
        }
        continue
      }
      const prefMap = prefRead.map

      const hasAnyProgress = new Set<string>()
      const hasCompletedLesson = new Set<string>()
      for (const row of progressRes.data) {
        if (!row.user_id) continue
        hasAnyProgress.add(row.user_id)
        if (row.status === 'completed') hasCompletedLesson.add(row.user_id)
      }

      // Pass 1: who is in a send window right now, in their own time.
      const inWindow = []
      for (const user of users) {
        if (!user.email) continue
        const userPref = prefMap.get(user.id)
        const timezone = resolveLearnerTimezone(user.timezone, userPref?.timezone)
        const local = getUserLocalTime(timezone, nowUtc)
        // ENG-01: level-triggered window (bypassed with force). Due from the learner's
        // preferred local hour until 22:00 local, so a missed hourly run is caught by the
        // next one; lifecycleIdempotencyKey keeps it to one email per sequence episode.
        const daytime = force || isInSendWindow(local, userPref?.preferredReminderHour ?? 9)
        // The evening email has its own hours; force only widens them for a count.
        const evening = (force && dryRun) || isEveningHour(local.localHour)
        if (!daytime && !evening) {
          result.skippedTimezone++
          continue
        }
        inWindow.push({
          user,
          email: user.email,
          userPref,
          timezone,
          localDate: local.localDate,
          localDayOfWeek: local.localDayOfWeek,
          localHour: local.localHour,
          daytime,
          evening,
        })
      }

      // Who has already had their share of email. Unreadable history skips the page.
      let histories = new Map<string, LearnerEmailHistory>()
      if (inWindow.length > 0) {
        try {
          histories = await loadFrequencyHistory(supabase, inWindow.map((c) => c.user.id), nowUtc)
        } catch (error) {
          result.pagesSkipped++
          result.proofNudges.pagesSkipped++
          const { logSystemError } = await import('@/lib/monitoring/logger')
          await logSystemError({
            severity: 'error',
            category: 'cron',
            operation: logOperation('history_query'),
            message: `Email history read failed in ${logOrigin}; page skipped: ${error instanceof Error ? error.message : String(error)}`,
          })
          lastSeenId = users[users.length - 1].id
          if (users.length < BATCH_SIZE) {
            reachedEnd = true
            break
          }
          continue
        }
      }

      // In their delivery hour and sent no lifecycle email this run: eligible for a proof nudge.
      const nudgeCandidates: NudgeCandidate[] = []
      const matched = []
      /** Learners an evening email would fit: their local midnight. */
      const evenings = new Map<string, Date>()
      const logRead = async (operation: string, what: string, error: unknown) => {
        const { logSystemError } = await import('@/lib/monitoring/logger')
        await logSystemError({
          severity: 'error',
          category: 'cron',
          operation: logOperation(operation),
          message: `${what} in ${logOrigin}: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
      const eligible = inWindow.filter((c) => {
        const history = histories.get(c.user.id)
        if (!history || !isFrequencyCapped(history, nowUtc)) return true
        result.skippedFrequencyCapped++
        return false
      })

      const followUps = await loadFollowUps(supabase, {
        candidates: eligible.filter((c) => c.daytime),
        progress: progressRes.data,
        wanted: (key) => dryRun || Boolean(enabled.get(key)),
        enabled: (key) => Boolean(enabled.get(key)),
        now: nowUtc,
        run: followUpRun,
        onError: (read, error) => logRead(`${read}_query`, `Follow-up read (${read}) failed; its emails skipped for this page`, error),
      })

      /** Today in the zone `last_streak_date` was written in, and what the streak rules need. */
      const streakInput = (user: (typeof users)[number]) => ({
        currentStreak: user.current_streak ?? 0,
        freezesAvailable: user.streak_freezes_available ?? 0,
        lastStreakDate: user.last_streak_date ?? null,
        studyDate: getLocalDateString(user.timezone || 'UTC', nowUtc),
      })
      const doneLessons = (userId: string) =>
        new Set(progressRes.data.filter((r) => r.user_id === userId && r.status === 'completed').map((r) => r.lesson_id))

      for (const candidate of eligible) {
        const { user, userPref, timezone, daytime, evening } = candidate
        const history = histories.get(user.id)
        // `last_streak_date` is written in the raw users.timezone, not the delivery zone.
        const studyTimezone = user.timezone || 'UTC'
        const studyDate = getLocalDateString(studyTimezone, nowUtc)

        // PROD-05: users.current_streak only resets on the learner's next activity, so a lapsed
        // learner still stores their old streak and qualifiesStreakBroken (currentStreak === 0)
        // could never fire. The snapshot carries the effective streak in their timezone instead.
        const { effectiveCurrentStreak } = getStreakStatusSummary(
          {
            currentStreak: user.current_streak ?? 0,
            longestStreak: user.longest_streak ?? 0,
            streakFreezesAvailable: user.streak_freezes_available ?? 0,
            lastActivityDate: user.last_streak_date ?? '',
          },
          studyTimezone,
          nowUtc
        )

        const snapshot: LifecycleUserSnapshot = {
          createdAt: user.created_at,
          currentStreak: effectiveCurrentStreak,
          longestStreak: user.longest_streak ?? 0,
          lastStreakDate: user.last_streak_date ?? null,
          hasAnyProgress: hasAnyProgress.has(user.id),
          hasCompletedLesson: hasCompletedLesson.has(user.id),
          localDate: studyDate,
        }

        const nudgeCandidate: NudgeCandidate = {
          id: user.id,
          email: candidate.email,
          name: user.name,
          preferences: userPref,
          history,
        }
        const dateFor = (key: LifecycleSequenceKey) => {
          if (key === 'lifecycle.streak_at_risk' || key === 'lifecycle.freeze_used') return candidate.localDate
          if (key === 'lifecycle.streak_broken' && snapshot.lastStreakDate) {
            return shiftLocalDate(snapshot.lastStreakDate, STREAK_BROKEN_QUIET_MIN_DAYS)
          }
          return studyDate
        }
        const item = (key: LifecycleSequenceKey, variables: Record<string, unknown> = {}): FollowUp => ({
          key,
          idempotencyKey: lifecycleIdempotencyKey(key, user.id, dateFor(key)),
          variables,
        })

        const items = daytime ? matchLifecycleSequences(snapshot, nowUtc).map((key) => item(key)) : []
        // An evening email that will go tonight keeps the day's one email for itself.
        const streak = streakInput(user)
        const eveningComes =
          (enabled.get('lifecycle.streak_at_risk') && qualifiesStreakAtRisk({ ...streak, currentStreak: effectiveCurrentStreak })) ||
          (enabled.get('lifecycle.freeze_used') && qualifiesFreezeUsed(streak))
        if (!eveningComes) items.push(...(followUps.get(user.id) ?? []))
        if (evening) {
          const tonight: FollowUp[] = []
          if (
            (dryRun || enabled.get('lifecycle.streak_at_risk')) &&
            qualifiesStreakAtRisk({ ...streak, currentStreak: effectiveCurrentStreak })
          ) {
            tonight.push(item('lifecycle.streak_at_risk', { currentStreak: effectiveCurrentStreak }))
          }
          if ((dryRun || enabled.get('lifecycle.freeze_used')) && qualifiesFreezeUsed(streak)) {
            tonight.push(
              item('lifecycle.freeze_used', {
                currentStreak: streak.currentStreak,
                ...(await nextLessonLink(doneLessons(user.id), followUpRun)),
              })
            )
          }
          if (tonight.length > 0) {
            items.unshift(...tonight)
            evenings.set(user.id, localDayStart(candidate.localDate, timezone))
          }
        }
        if (items.length === 0) {
          if (daytime) {
            result.skippedNoSegment++
            nudgeCandidates.push(nudgeCandidate)
          }
          continue
        }
        matched.push({ ...candidate, items, nudgeCandidate })
      }

      // XP earned since local midnight means they already studied today, whatever the streak says.
      const studiedToday = new Set<string>()
      if (evenings.size > 0) {
        const since = new Date(Math.min(...[...evenings.values()].map((d) => d.getTime()))).toISOString()
        try {
          const events = await fetchAllRows<{ user_id: string | null; created_at: string }>((lo, hi) =>
            supabase
              .from('xp_events')
              .select('user_id, created_at')
              .in('user_id', [...evenings.keys()])
              .gte('created_at', since)
              .order('id')
              .range(lo, hi)
          )
          for (const event of events) {
            const midnight = evenings.get(event.user_id ?? '')
            if (midnight && new Date(event.created_at) >= midnight) studiedToday.add(event.user_id ?? '')
          }
        } catch (error) {
          for (const id of evenings.keys()) studiedToday.add(id)
          await logRead('xp_query', 'XP read failed; no evening email for this page', error)
        }
      }
      for (const m of matched) {
        if (studiedToday.has(m.user.id)) m.items = m.items.filter((i) => !EVENING_KEYS.includes(i.key))
      }

      // Emails an earlier run already queued, and addresses that must not be written to, are
      // dropped in one read each rather than refused one by one (and logged) every hour.
      const [alreadyQueued, suppressed] = await Promise.all([
        findQueuedIdempotencyKeys(
          supabase,
          matched.flatMap((m) =>
            m.items.flatMap((i) => [i.idempotencyKey, ...legacyLifecycleKeys(i.key, m.user.id, m.localDate)])
          )
        ),
        findSuppressedEmails(supabase, matched.map((m) => m.email)),
      ])

      const lifecycleDue: Array<(typeof matched)[number] & { send: FollowUp }> = []
      for (const m of matched) {
        const { user, userPref, nudgeCandidate, daytime } = m
        const fallThrough = () => {
          if (daytime) nudgeCandidates.push(nudgeCandidate)
        }
        // No free room left today: no weekly email.
        const items = m.items.filter((i) => !isWeeklyEmail(i.key) || (followUpRun.digestRoom ?? 0) > 0)
        if (items.length === 0) {
          fallThrough()
          continue
        }
        const unused = items.filter(
          (i) =>
            ![i.idempotencyKey, ...legacyLifecycleKeys(i.key, user.id, m.localDate)].some((k) => alreadyQueued.has(k))
        )
        if (unused.length === 0) {
          result.skippedAlreadyQueued++
          continue
        }
        if (
          suppressed.has(m.email.trim().toLowerCase()) ||
          (userPref && !isChannelEnabledByPreferences(userPref, 'learning', 'email'))
        ) {
          result.skippedUnreachable++
          fallThrough()
          continue
        }
        const send = unused.find((i) => enabled.get(i.key))
        const counted = new Set<LifecycleSequenceKey>()
        if (dryRun) {
          // Switched-off keys that would come first: who a switch-on would reach.
          for (const i of unused) {
            if (i === send) break
            if (!enabled.get(i.key)) counted.add(i.key)
          }
          for (const key of counted) result.queuedBySequence[key]++
        }
        if ([send?.key ?? '', ...counted].some(isWeeklyEmail)) followUpRun.digestRoom!--
        if (!send) {
          fallThrough()
          continue
        }

        // Deterministic holdout per sequence (0 percent by default). Held-out users remain
        // eligible for all other product behaviour; only this sequence is withheld.
        // Recorded as an auditable notification_events row so the treatment/holdout
        // split is queryable for D14 measurement.
        if (isLifecycleHoldout(user.id, send.key)) {
          result.heldOut++
          if (!dryRun) {
            await recordHoldoutEvent(supabase, user.id, send.key, send.idempotencyKey)
          }
          fallThrough()
          continue
        }
        lifecycleDue.push({ ...m, send })
      }

      // Growth R5 B10: the comeback emails carry the learner's own next step. Proof state loads
      // once for this page's lifecycle sends; a failed read only drops the line.
      const proofStates =
        !dryRun && lifecycleDue.length > 0
          ? await loadProofStates(supabase, lifecycleDue.map((d) => d.user.id)).catch(() => null)
          : null

      const queueOne = async (due: (typeof lifecycleDue)[number]) => {
        const { user, userPref, nudgeCandidate } = due
        const { key: sequenceKey, idempotencyKey, variables } = due.send
        if (dryRun) {
          // Counted as it would be sent; the learner is then not a nudge candidate either.
          result.lifecycleQueued++
          result.queuedBySequence[sequenceKey]++
          return
        }
        const userName = user.name || due.email.split('@')[0]
        const proofState = proofStates?.get(user.id)
        const nextStep = proofState ? selectProofNextStep(proofState) : null
        const hasStep = nextStep !== null && nextStep.kind !== 'none'
        const endsTonight = EVENING_KEYS.includes(sequenceKey)
        const enqueued = await enqueueNotificationItem({
          userId: user.id,
          toEmail: due.email,
          toName: userName,
          channel: 'email',
          templateKey: sequenceKey,
          templateVariables: {
            userName,
            sequence: sequenceKey,
            proofStepText: hasStep ? nextStep.text : null,
            proofStepUrl: hasStep ? `${siteOrigin}${nextStep.path}` : null,
            // The follow-up template tags only links that start with this.
            appUrl: siteOrigin,
            ...variables,
          },
          eventId: idempotencyKey,
          idempotencyKey,
          eventType: sequenceKey,
          category: 'learning',
          priorityLevel: 'medium',
          preloadedPreferences: userPref,
          preloadedHistory: nudgeCandidate.history,
          // Evening emails are worthless once the learner's day is over. A follow-up held back
          // for longer than two days may no longer be true (passed, sent back, started, stopped).
          expiresAt: endsTonight
            ? localDayStart(shiftLocalDate(due.localDate, 1), due.timezone)
            : EXPIRING_FOLLOW_UPS.includes(sequenceKey) || isWeeklyEmail(sequenceKey)
              ? new Date(nowUtc.getTime() + 2 * 24 * 60 * 60 * 1000)
              : undefined,
        })
        if (enqueued.success) {
          result.lifecycleQueued++
          result.queuedBySequence[sequenceKey]++
          // A failed write is let go: the week's key already stops a second email.
          if (due.send.rotation) {
            const at = nowUtc.toISOString()
            await supabase
              .from('email_rotation')
              .upsert(
                { user_id: user.id, ...due.send.rotation, last_queue_id: enqueued.queueId ?? null, last_sent_at: at, updated_at: at },
                { onConflict: 'user_id' }
              )
          }
        } else if (!enqueued.duplicate && !RETRY_LATER.includes(enqueued.refusal ?? '') && due.daytime) {
          // A genuine skip (preference, toggle, suppression): the learner may get a nudge instead.
          nudgeCandidates.push(nudgeCandidate)
        }
      }

      // A page cut off by the deadline keeps the cursor before it, so the next run redoes it;
      // the idempotency keys keep what was already queued from going twice.
      let cutOff = false
      for (let start = 0; start < lifecycleDue.length; start += ENQUEUE_GROUP) {
        if (Date.now() >= deadline) {
          cutOff = true
          break
        }
        await Promise.all(lifecycleDue.slice(start, start + ENQUEUE_GROUP).map(queueOne))
      }
      if (cutOff) break

      // In-app notes for learners at their send hour, capped ones included: neither is an email.
      if (!dryRun) {
        const notes: Array<() => Promise<unknown>> = inWindow
          .filter((c) => c.daytime && enabled.get('lifecycle.freeze_used') && qualifiesFreezeUsed(streakInput(c.user)))
          .map((c) => () =>
            createInAppNotification({
              userId: c.user.id,
              category: 'learning',
              title: 'Your streak freeze has you covered',
              body: 'You missed yesterday. Do one lesson today and your streak carries on.',
              actionUrl: '/dashboard',
              idempotencyKey: `streak-freeze-${c.user.id}-${c.localDate}`,
              preloadedPreferences: c.userPref,
            })
          )
        // Weekly goal, Thursday to Saturday, in the first hour of the send window only, so each
        // learner is looked at once a day.
        const goalDue = inWindow.filter(
          (c) =>
            c.daytime &&
            c.localDayOfWeek >= 4 &&
            (force || c.localHour === (c.userPref?.preferredReminderHour ?? 9))
        )
        if (goalDue.length > 0) {
          // Its own read: before the column exists this fails, and the run must not.
          try {
            const goals = await supabase.from('users').select('id, weekly_goal_lessons').in('id', goalDue.map((c) => c.user.id))
            for (const row of goals.data ?? []) {
              if (row.weekly_goal_lessons) notes.push(() => evaluateWeeklyGoalNudge(supabase, row.id, nowUtc))
            }
          } catch {
            // No goals this run.
          }
        }
        for (let start = 0; start < notes.length; start += ENQUEUE_GROUP) {
          if (Date.now() >= deadline) {
            cutOff = true
            break
          }
          await Promise.allSettled(notes.slice(start, start + ENQUEUE_GROUP).map((note) => note()))
        }
      }

      // Proof nudges for this page. A failure here never stops the lifecycle run.
      try {
        const nudges = await runProofNudgesForPage(supabase, nudgeCandidates, {
          now: nowUtc,
          dryRun,
          enabled: nudgeToggles,
          deadlineMs: deadline,
        })
        result.proofNudges.sent['nudge.portfolio_ready'] += nudges.sent['nudge.portfolio_ready']
        result.proofNudges.sent['nudge.fellow_eligible'] += nudges.sent['nudge.fellow_eligible']
        result.proofNudges.heldOut += nudges.heldOut
        cutOff ||= Boolean(nudges.stopped)
        if (nudges.skipped) result.proofNudges.pagesSkipped++
        if (nudges.failed > 0) {
          const { logSystemError } = await import('@/lib/monitoring/logger')
          await logSystemError({
            severity: 'error',
            category: 'cron',
            operation: logOperation('proof_nudges'),
            message: `Proof nudges failed for ${nudges.failed} learner(s) in ${logOrigin}; they are retried on the next run`,
          })
        }
      } catch (nudgeErr) {
        result.proofNudges.pagesSkipped++
        console.error(`${logPrefix} Proof nudges failed for a page:`, nudgeErr)
      }

      if (cutOff) break
      lastSeenId = users[users.length - 1].id
      if (users.length < BATCH_SIZE) {
        reachedEnd = true
        break
      }
    }
  } catch (err) {
    console.error(`${logPrefix} Failed to process lifecycle sequences:`, err)
    const { logSystemError } = await import('@/lib/monitoring/logger')
    await logSystemError({
      severity: 'error',
      category: 'cron',
      operation: logOperation('exception'),
      message: `Unhandled exception in ${logOrigin}: ${err instanceof Error ? err.message : String(err)}`,
    })
  }

  result.switchedOff.push(...[...nudgeToggles].filter(([, on]) => !on).map(([key]) => key))
  result.complete = reachedEnd
  if (!dryRun) await writeRunCursor(supabase, 'lifecycle', reachedEnd ? null : lastSeenId)

  return result
}

/**
 * Records a holdout assignment as an auditable `notification_events` row so the
 * treatment/holdout split can be measured server-side without a separate platform.
 * Non-fatal: a logging failure never blocks the run.
 *
 * ENG-01: a held-out learner stays due on every hourly run of their send window, so the row
 * carries the email's idempotency key and is written once per key. The admin readout counts
 * these rows, and one per run would inflate the holdout arm. If the existence check itself
 * fails, the row is written anyway (an extra audit row is better than a missing one).
 */
async function recordHoldoutEvent(
  supabase: ReturnType<typeof createServiceRoleClient>,
  userId: string,
  sequenceKey: LifecycleSequenceKey,
  idempotencyKey: string
): Promise<void> {
  try {
    try {
      let existing = supabase
        .from('notification_events')
        .select('id')
        .eq('user_id', userId)
        .eq('skipped_reason', `lifecycle_holdout:${sequenceKey}`)
      // D+1 and D+3 happen once per account, so any earlier row (including pre-ENG-01 rows
      // without a key) already records this holdout. Streak-broken can recur per lapse.
      if (sequenceKey === 'lifecycle.streak_broken') existing = existing.eq('payload->>idempotencyKey', idempotencyKey)
      const { data, error } = await existing.limit(1)
      if (!error && data && data.length > 0) return
    } catch {
      // Fall through to the insert.
    }
    await supabase.from('notification_events').insert({
      event_type: sequenceKey,
      user_id: userId,
      payload: { sequence: sequenceKey, idempotencyKey } as unknown as import('@/lib/supabase').Json,
      channels_notified: [],
      skipped_reason: `lifecycle_holdout:${sequenceKey}`,
      created_at: new Date().toISOString(),
    })
  } catch {
    // Non-fatal audit helper
  }
}
