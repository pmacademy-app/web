import { after, NextResponse } from 'next/server'
import { z } from 'zod'

import { withRoute } from '@/lib/api/with-route'
import { EmailAutomationsService } from '@/lib/notifications/automations/service'
import { getBatchUserNotificationPreferences } from '@/lib/notifications/preferences/defaults'
import { enqueueNotificationItem } from '@/lib/notifications/queue/processor'
import { getDueCardsCounts } from '@/lib/flashcards-due-counts'
import { withCronHeartbeat } from '@/lib/monitoring/cron-heartbeat'
import {
  daysSinceLastActivity,
  endOfLocalDay,
  localRecapWeekday,
  shouldSendReminder,
} from '@/lib/notifications/reminder-cadence'
import { isFrequencyCapped, loadFrequencyHistory, wouldBlockRecap } from '@/lib/notifications/frequency-cap'
import { findQueuedIdempotencyKeys, isInSendWindow } from '@/lib/notifications/send-window'
import { getDaysDifference, getLocalDateString, getStreakStatusSummary } from '@/lib/streaks/streaks'
import { createServiceRoleClient } from '@/lib/supabase'
import { readRunCursor, writeRunCursor } from '@/lib/notifications/run-cursor'

/** Keyset pagination batch size for daily reminder processing */
const BATCH_SIZE = 100
/** Safety bound on total pages processed per cron invocation to prevent runaway loops */
const MAX_PAGES = 50
/** Maximum execution duration per cron run to respect serverless function deadlines (50s) */
const MAX_EXECUTION_MS = 50_000

/**
 * `force=true` bypasses the schedule-window check. Every value is accepted, as
 * before migration — only the literal string 'true' has an effect — so declaring
 * the schema moves the parsing into the contract without changing behaviour.
 */
const forceQuerySchema = z.object({ force: z.string().optional() })

// Vercel Hobby allows up to 60 s. Without this the default is much lower, and a
// run cut off mid-batch leaves claimed rows half done.
export const maxDuration = 60

export const POST = withRoute(
  {
    actor: { allow: ['cron'] },
    operation: 'cron.daily_reminder',
    domain: 'cron',
    summary: 'Unhandled exception in /api/cron/daily-reminder',
    query: forceQuerySchema,
    onDenied: async () => {
      const { logSystemError } = await import('@/lib/monitoring/logger')
      await logSystemError({
        severity: 'warning',
        category: 'cron',
        operation: 'cron_daily_reminder_auth',
        message: 'Unauthorized cron request: CRON_SECRET required on /api/cron/daily-reminder',
      })
    },
  },
  async ({ query }) => withCronHeartbeat('daily-reminder', async () => {
    const isEnabled = await EmailAutomationsService.isAutomationEnabled('learning.daily_reminder')
    const isGlobalPause = await EmailAutomationsService.isGlobalPauseActive()
    const schedules = await EmailAutomationsService.getDigestSchedules()
    const dailySched = schedules.dailyReminder

    if (!isEnabled || isGlobalPause || !dailySched.enabled) {
      return NextResponse.json({
        success: true,
        message: 'Daily reminder disabled via Admin Automations or Global Pause',
        isEnabled,
        isGlobalPause,
        scheduleEnabled: dailySched.enabled,
        remindersQueued: 0,
      })
    }

    const isForced = query.force === 'true'
    // Same-day rules: no morning reminder when another email covers the learner that day.
    const recapOn =
      schedules.weeklyRecap.enabled &&
      (await EmailAutomationsService.isAutomationEnabled('learning.weekly_recap'))
    const streakEmailOn = await EmailAutomationsService.isAutomationEnabled('lifecycle.streak_at_risk')
    const freezeEmailOn = await EmailAutomationsService.isAutomationEnabled('lifecycle.freeze_used')

    const supabase = createServiceRoleClient()
    let remindersQueued = 0
    let remindersSkippedTimezone = 0
    let remindersSkippedActiveToday = 0
    let remindersSkippedNoDueCards = 0
    let remindersSkippedAlreadyQueued = 0
    let remindersSkippedCadence = 0
    let remindersSkippedRecapDay = 0
    let remindersSkippedStreakEmail = 0
    let remindersSkippedFrequencyCapped = 0
    let skippedPages = 0

    const startTime = Date.now()
    // Set when the run did not do its job (users read failed, or an exception), so the
    // response is a 500 and withCronHeartbeat records the run as failed (audit #3).
    let failure: string | null = null

    // Set when this run reached the last user, so the saved cursor is cleared.
    let reachedEnd = false
    let lastSeenId: string | null = null

    try {
      // Carry on from where the previous run stopped (see lib/notifications/run-cursor).
      lastSeenId = await readRunCursor(supabase, 'daily-reminder')

      for (let page = 0; page < MAX_PAGES; page++) {
        // Enforce execution budget to guarantee return before serverless deadline
        if (Date.now() - startTime > MAX_EXECUTION_MS) {
          console.warn('[cron/daily-reminder] Reached execution deadline, stopping pagination')
          break
        }

        // Phase 1.3 — audience inversion. The previous `.gt('current_streak', 0)`
        // filter mailed only the already-engaged and went silent the moment a streak
        // broke, so lapsed learners (exactly the people a reminder should reach) were
        // never contacted. We now page the full base and decide per user below using
        // real activity/due-card data, preserving the T3 keyset pagination.
        let queryBuilder = supabase
          .from('users')
          .select('id, email, name, created_at, current_streak, longest_streak, streak_freezes_available, last_streak_date, timezone')
          .not('email', 'is', null)

        if (lastSeenId) {
          queryBuilder = queryBuilder.gt('id', lastSeenId)
        }

        const { data: rawUsers, error: queryErr } = await queryBuilder
          .order('id', { ascending: true })
          .limit(BATCH_SIZE)

        if (queryErr) {
          const { logSystemError } = await import('@/lib/monitoring/logger')
          after(() => logSystemError({
            severity: 'error',
            category: 'cron',
            operation: 'cron_daily_reminder_query',
            message: `Database query failure in /api/cron/daily-reminder: ${queryErr.message}`,
          }))
          failure = 'users query failed'
          break
        }

        const users = (rawUsers || []) as Array<{
          id: string
          email: string
          name?: string
          created_at?: string | null
          current_streak?: number
          longest_streak?: number
          streak_freezes_available?: number
          last_streak_date?: string | null
          timezone?: string | null
        }>
        if (users.length === 0) {
          reachedEnd = true
          break
        }

        const userIds = users.map((u) => u.id)
        // Batch resolve notification preferences for this entire page (anti-N+1).
        // Strict: with defaults standing in for a failed read, a learner who opted out
        // would be mailed, so a failed read skips the page until the next run (CQ-03).
        let prefMap: Awaited<ReturnType<typeof getBatchUserNotificationPreferences>>
        try {
          prefMap = await getBatchUserNotificationPreferences(supabase, userIds, { strict: true })
        } catch (prefErr) {
          skippedPages++
          const { logSystemError } = await import('@/lib/monitoring/logger')
          after(() => logSystemError({
            severity: 'error',
            category: 'cron',
            operation: 'cron_daily_reminder_preferences',
            message: `Notification preferences read failed in /api/cron/daily-reminder; page skipped: ${prefErr instanceof Error ? prefErr.message : String(prefErr)}`,
          }))
          lastSeenId = users[users.length - 1].id
          if (users.length < BATCH_SIZE) {
            reachedEnd = true
            break
          }
          continue
        }

        const { getUserLocalTime, resolveLearnerTimezone } = await import('@/lib/notifications/timezone')
        // One clock per page, so the send window, the cadence and the streak agree on "today".
        const now = new Date()

        // ENG-01: level-triggered window. A learner is due from their preferred local hour
        // until 22:00 local (bypassed with force=true), so a missed hourly run is picked up
        // by the next one. The per-local-date idempotency key keeps it to one reminder a
        // day; learners whose key is already queued are skipped here in one read, before
        // any per-learner work.
        const dueThisRun = new Map<
          string,
          { timezone: string; localTime: ReturnType<typeof getUserLocalTime>; idempotencyKey: string }
        >()
        for (const user of users) {
          if (!user.email) continue
          const userPref = prefMap.get(user.id)
          // Delivery time only. Streak days below stay in the raw users.timezone, the zone
          // last_streak_date was written in.
          const timezone = resolveLearnerTimezone(user.timezone, userPref?.timezone)
          const userLocalTime = getUserLocalTime(timezone, now)
          const targetHour = userPref?.preferredReminderHour ?? 9
          if (!isForced && !isInSendWindow(userLocalTime, targetHour)) continue
          dueThisRun.set(user.id, {
            timezone,
            localTime: userLocalTime,
            idempotencyKey: `daily-reminder-${user.id}-${userLocalTime.localDate}`,
          })
        }
        const alreadyQueued = await findQueuedIdempotencyKeys(
          supabase,
          [...dueThisRun.values()].map((d) => d.idempotencyKey)
        )

        const candidates: Array<{ user: (typeof users)[number]; due: NonNullable<ReturnType<typeof dueThisRun.get>> }> = []
        for (const user of users) {
          if (!user.email) continue

          const due = dueThisRun.get(user.id)
          if (!due) {
            remindersSkippedTimezone++
            continue
          }
          if (alreadyQueued.has(due.idempotencyKey)) {
            remindersSkippedAlreadyQueued++
            continue
          }
          const studyTimezone = user.timezone || 'UTC'
          const studyToday = getLocalDateString(studyTimezone, now)

          // Phase 1.3 — a learner who already registered activity *today* (their
          // `last_streak_date`, stored in local-date terms by the streak engine,
          // equals today) has no need of a "come review" nudge. Skipping them keeps
          // the reminder targeted at the lapsed/quiet audience.
          if (user.last_streak_date && user.last_streak_date === studyToday) {
            remindersSkippedActiveToday++
            continue
          }

          // PROD-05 (Q8): back off with time since last activity (last_streak_date, else
          // signup). Daily for days 0 to 3, then days 7, 14 and 30, then stop. Checked before
          // the due-card read so a lapsed learner costs no query.
          const quietDays = daysSinceLastActivity({
            lastStreakDate: user.last_streak_date,
            createdAt: user.created_at,
            localDate: studyToday,
            timezone: studyTimezone,
          })
          if (!shouldSendReminder(quietDays)) {
            remindersSkippedCadence++
            continue
          }

          const daysSinceStudy = user.last_streak_date
            ? getDaysDifference(user.last_streak_date, studyToday)
            : null

          // On recap day a learner active in the last 7 days gets the recap instead: with a
          // limit of 1 email a day, a reminder now would get the recap refused.
          if (
            recapOn &&
            daysSinceStudy !== null &&
            daysSinceStudy < 7 &&
            due.localTime.localDayOfWeek === localRecapWeekday(schedules.weeklyRecap, due.timezone, now)
          ) {
            remindersSkippedRecapDay++
            continue
          }

          // Dropped only when tonight's email really covers this learner: at risk (studied
          // yesterday, no freeze) or freeze used (two days ago, a freeze available).
          // shortcut: does not check that the day's regular sends will last until 8 PM; hold
          // some back for priority 11 when full days (350 sent) become normal.
          const hasFreeze = (user.streak_freezes_available ?? 0) > 0
          const eveningEmailCovers =
            (streakEmailOn && daysSinceStudy === 1 && !hasFreeze) ||
            (freezeEmailOn && daysSinceStudy === 2 && hasFreeze)
          if (eveningEmailCovers && (user.current_streak ?? 0) >= 3) {
            remindersSkippedStreakEmail++
            continue
          }

          candidates.push({ user, due })
        }

        // Phase 1.6: use the REAL due-card count from the SRS engine, never a hardcoded
        // placeholder. Users with zero due cards (including everyone who has never started a
        // lesson, and so has no unlocked cards) are suppressed: sending "you have cards
        // waiting" to someone with none is the same defect as a zero-activity recap. The
        // never-started audience is owned by the D+1 lifecycle sequence instead (see
        // /api/cron/lifecycle), so no user is contacted twice for the same gap.
        // One batched read for the page's remaining learners (audit #16); a failed read
        // suppresses their sends, as the per-learner read did.
        let dueCounts: Map<string, number> | null = null
        if (candidates.length > 0) {
          try {
            dueCounts = await getDueCardsCounts(supabase, candidates.map((c) => c.user.id), now)
          } catch (dueErr) {
            console.warn('[cron/daily-reminder] due-card counts failed; suppressing sends for this page', dueErr)
          }
        }

        const withDueCards = candidates.filter(({ user }) => (dueCounts?.get(user.id) ?? 0) > 0)
        remindersSkippedNoDueCards += candidates.length - withDueCards.length

        // One history read for the page. Unreadable: nothing is sent to this page.
        let histories: Awaited<ReturnType<typeof loadFrequencyHistory>> = new Map()
        if (withDueCards.length > 0) {
          try {
            histories = await loadFrequencyHistory(supabase, withDueCards.map((c) => c.user.id), now)
          } catch (historyErr) {
            skippedPages++
            withDueCards.length = 0
            const { logSystemError } = await import('@/lib/monitoring/logger')
            after(() => logSystemError({
              severity: 'error',
              category: 'cron',
              operation: 'cron_daily_reminder_history',
              message: `Email history read failed in /api/cron/daily-reminder; page skipped: ${historyErr instanceof Error ? historyErr.message : String(historyErr)}`,
            }))
          }
        }

        for (const { user, due } of withDueCards) {
          const dueCount = dueCounts?.get(user.id) ?? 0
          // Silent: an enqueue refusal would write a skipped-event row every hour.
          const history = histories.get(user.id)
          // The recap goes to learners who study, so only their reminders leave room for it.
          const expectsRecap =
            recapOn &&
            Boolean(user.last_streak_date) &&
            getDaysDifference(user.last_streak_date!, getLocalDateString(user.timezone || 'UTC', now)) < 7
          if (history && (isFrequencyCapped(history, now) || (expectsRecap && wouldBlockRecap(history, now)))) {
            remindersSkippedFrequencyCapped++
            continue
          }

          const userPref = prefMap.get(user.id)
          // PROD-05: users.current_streak only resets on the learner's next activity, so a
          // lapsed learner still stores their old streak. The email shows the effective
          // streak in their timezone (0 once it has broken, freezes included).
          const { effectiveCurrentStreak } = getStreakStatusSummary(
            {
              currentStreak: user.current_streak ?? 0,
              longestStreak: user.longest_streak ?? 0,
              streakFreezesAvailable: user.streak_freezes_available ?? 0,
              lastActivityDate: user.last_streak_date ?? '',
            },
            user.timezone || 'UTC',
            now
          )

          const idempotencyKey = due.idempotencyKey
          const result = await enqueueNotificationItem({
            userId: user.id,
            toEmail: user.email,
            toName: user.name || user.email.split('@')[0],
            channel: 'email',
            templateKey: 'learning.daily_reminder',
            templateVariables: {
              userName: user.name || user.email.split('@')[0],
              currentStreak: effectiveCurrentStreak,
              longestStreak: user.longest_streak ?? 0,
              dueCount,
            },
            eventId: idempotencyKey,
            idempotencyKey,
            eventType: 'learning.daily_reminder',
            category: 'learning',
            priorityLevel: 'medium',
            preloadedPreferences: userPref,
            preloadedHistory: history,
            expiresAt: endOfLocalDay(due.timezone, now),
          })
          if (result.success) remindersQueued++
        }

        lastSeenId = users[users.length - 1].id
        if (users.length < BATCH_SIZE) {
          reachedEnd = true
          break
        }
      }

      if (!failure) {
        await writeRunCursor(supabase, 'daily-reminder', reachedEnd ? null : lastSeenId)
        await EmailAutomationsService.recordDigestRun('dailyReminder')
      }
    } catch (err) {
      failure = 'unhandled exception'
      const { logSystemError } = await import('@/lib/monitoring/logger')
      after(() => logSystemError({
        severity: 'error',
        category: 'cron',
        operation: 'cron_daily_reminder_exception',
        message: `Unhandled exception in /api/cron/daily-reminder: ${err instanceof Error ? err.message : String(err)}`,
      }))
    }

    return NextResponse.json({
      success: failure === null,
      ...(failure ? { error: failure } : {}),
      timestamp: new Date().toISOString(),
      remindersQueued,
      remindersSkippedTimezone,
      remindersSkippedActiveToday,
      remindersSkippedNoDueCards,
      remindersSkippedAlreadyQueued,
      remindersSkippedCadence,
      remindersSkippedRecapDay,
      remindersSkippedStreakEmail,
      remindersSkippedFrequencyCapped,
      skippedPages,
      // false means the time budget ran out; the next run continues from the saved cursor.
      reachedEnd,
    }, { status: failure ? 500 : 200 })
  })
)
