import { createServiceRoleClient } from '@/lib/supabase'
import { currentDailyQuotaKey } from '../daily-quota-key'
import { EMAIL_HTTP_TIMEOUT_MS } from '../config'
import type {
  EmailAutomationKey,
  EmailAutomationMeta,
  EmailAutomationsState,
  EmailDigestSchedules,
  WeeklyRecapSchedule,
  DailyReminderSchedule,
} from './types'

export const DEFAULT_DIGEST_SCHEDULES: EmailDigestSchedules = {
  weeklyRecap: {
    enabled: true,
    dayOfWeek: 1, // Monday
    hourUtc: 3,   // 03:30 UTC (09:00 AM IST)
    lastRunAt: null,
  },
  dailyReminder: {
    enabled: true,
    hourUtc: 3,   // 03:30 UTC (09:00 AM IST)
    lastRunAt: null,
  },
}

export const AUTOMATION_METADATA: Array<Omit<EmailAutomationMeta, 'enabled'>> = [
  // Critical Auth (Always On - Non-Toggleable)
  { key: 'auth.verify_email', name: 'Email Verification', description: 'Immediate account verification email with secure token link.', category: 'Transactional', isCritical: true },
  { key: 'auth.password_reset', name: 'Password Reset', description: 'Immediate password reset link email for recovery.', category: 'Transactional', isCritical: true },
  { key: 'auth.email_change_verify', name: 'Email Change Verification', description: 'Confirmation link sent when a user changes their account email (Settings → Security).', category: 'Transactional', isCritical: true },

  // Optional Transactional
  { key: 'auth.welcome', name: 'Welcome Email', description: 'Triggered exactly once upon new user account creation.', category: 'Transactional', isCritical: false },
  { key: 'learning.module_complete', name: 'Module Completion', description: 'Triggered when a learner completes the last open lesson of a module.', category: 'Transactional', isCritical: false },
  { key: 'achievement.badge_earned', name: 'Badge Earned', description: 'Triggered when a learner earns a new achievement badge.', category: 'Transactional', isCritical: false },
  { key: 'achievement.level_up', name: 'Level Up', description: 'Triggered when a learner reaches a new XP level milestone.', category: 'Transactional', isCritical: false },
  { key: 'achievement.certificate', name: 'Certificate Generated', description: 'Triggered when a digital completion certificate is issued.', category: 'Transactional', isCritical: false },
  { key: 'achievement.portfolio_published', name: 'Portfolio Published', description: 'Triggered when a user publishes their portfolio.', category: 'Transactional', isCritical: false },
  { key: 'achievement.fellow_granted', name: 'PM Fellow Granted', description: 'Triggered when a learner is granted PM Fellow status.', category: 'Transactional', isCritical: false },
  { key: 'nudge.portfolio_ready', name: 'Portfolio Ready Nudge', description: 'Asks learners whose portfolio is ready but private to publish it (once, plus one reminder after 7 days).', category: 'Scheduled', isCritical: false },
  { key: 'nudge.fellow_eligible', name: 'Fellow Eligible Nudge', description: 'Tells learners who qualify for PM Fellow (and were never rejected) to request it (once, plus one reminder).', category: 'Scheduled', isCritical: false },
  { key: 'achievement.capstone_published', name: 'Capstone Published', description: 'Triggered when a reviewed capstone is published to the learner\'s portfolio.', category: 'Transactional', isCritical: false },
  { key: 'learning.capstone_reviewed', name: 'Capstone Reviewed', description: 'Triggered when a review does not put the capstone on a public portfolio: approved but private, changes requested, or rejected.', category: 'Transactional', isCritical: false },

  // Scheduled Digests
  { key: 'learning.weekly_recap', name: 'Weekly Recap', description: 'Weekly summary email sent to active learners (Mondays 09:00 IST / 03:30 UTC).', category: 'Scheduled', isCritical: false },
  { key: 'learning.daily_reminder', name: 'Daily Review Reminder', description: 'Daily SRS review and streak alert sent to active learners (Daily 09:00 IST / 03:30 UTC).', category: 'Scheduled', isCritical: false },


  // Phase 1.5: Lifecycle Reactivation Sequences
  { key: 'lifecycle.d1_never_started', name: 'D+1 Never Started', description: 'Nudges learners who signed up ~1 day ago but have not started any lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d3_never_started', name: 'D+3 Never Started', description: 'Sends one link to lesson 1 to learners who signed up ~3 days ago and still have no progress.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d3_started_not_finished', name: 'D+3 Started, Not Finished', description: 'Brings back learners who started ~3 days ago but have not completed the first milestone.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.streak_broken', name: 'Streak Broken Comeback', description: 'Reactivates previously-active learners whose streak broke and who have since gone quiet.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.streak_at_risk', name: 'Streak at Risk', description: 'Evening email (8 PM local time) to learners with a streak of 3 days or more, no freeze left and nothing studied today. While it is on, these learners get no morning reminder.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d7_never_started', name: 'D+7 Never Started', description: 'Sent once, 7 days after signup, to learners who have not started any lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d14_never_started', name: 'D+14 Never Started', description: 'Sent once, 14 days after signup, to learners who have not started any lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d30_never_started', name: 'D+30 Never Started', description: 'The last first-lesson email, sent once 30 days after signup.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.freeze_used', name: 'Streak Freeze Used', description: 'Evening email to learners who missed yesterday and have a streak freeze that can still save a streak of 3 days or more if they study today. Also shows an in-app note.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d60_quiet', name: 'Quiet for 60 Days', description: 'Sent once to learners who have not studied for 60 days, with the newest blog posts.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.d90_quiet', name: 'Quiet for 90 Days', description: 'Sent once to learners who have not studied for 90 days.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.lesson_below_70', name: 'Lesson Below 70 Percent', description: 'Sent once per lesson when a learner tried the quiz, scored under 70 percent and has not come back for 2 days.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.capstone_draft', name: 'Capstone Draft Waiting', description: 'Sent once when a capstone draft has not been touched for 5 days.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.capstone_changes', name: 'Capstone Changes Waiting', description: 'Sent once per review when changes were asked for and the capstone was not sent back after 5 days.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.next_module', name: 'Next Module', description: 'Sent once when a learner finished a module 3 or more days ago and has not started the next one.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.certificate_followup', name: 'Certificate Follow-up', description: 'Sent once, 3 days after a certificate, about adding it to LinkedIn, inviting a friend and writing a review.', category: 'Scheduled', isCritical: false },
  // Weekly emails to learners quiet for 30 days or more: each gets one a week, in rotation.
  { key: 'lifecycle.weekly_digest', name: 'Weekly: New Blog Posts', description: 'The newest blog posts and one lesson. Only in a week with a new post.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_next_lesson', name: 'Weekly: Your Next Lesson', description: 'Their next unfinished lesson, or lesson 1 if they never started.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_interview_question', name: 'Weekly: Interview Question', description: 'One interview question from a lesson, with a link to the lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_where_you_stopped', name: 'Weekly: Where You Stopped', description: 'How many lessons they finished and what comes next. Only for learners who started a lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_capstone_brief', name: 'Weekly: Capstone Brief', description: 'One capstone brief with its tagline and hours.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_finished_work', name: 'Weekly: Finished Work', description: 'A link to another learner\'s public finished capstone. Their name is not in the email.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_framework', name: 'Weekly: One Framework', description: 'One product framework and when to use it.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_quiz_question', name: 'Weekly: Quiz Question', description: 'One quiz question with its options. The answer is in the lesson.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_whats_new', name: 'Weekly: What Is New', description: 'What is new on Prodily since they last studied, for up to 60 days after it ships.', category: 'Scheduled', isCritical: false },
  { key: 'lifecycle.weekly_keep_writing', name: 'Weekly: Keep Writing?', description: 'Asks whether to keep the weekly email, send fewer or stop.', category: 'Scheduled', isCritical: false },
  { key: 'contact.auto_reply', name: 'Contact Form Auto-reply', description: 'Tells a person who used the contact form that the message arrived. At most 1 per address a day and 15 a day in total.', category: 'Transactional', isCritical: false },
  { key: 'marketing.campaign', name: 'Campaigns', description: 'Emails you write and schedule yourself. Switching this off pauses every campaign.', category: 'Scheduled', isCritical: false },

  // Internal
  { key: 'owner.daily_summary', name: 'Owner Daily Summary', description: 'One email a day to the site owner (9 AM IST) with what is waiting for review and yesterday\'s numbers.', category: 'System', isCritical: false },
]

export const DEFAULT_AUTOMATION_TOGGLES: Record<EmailAutomationKey, boolean> = {
  'auth.verify_email': true,
  'auth.password_reset': true,
  'auth.email_change_verify': true,
  'auth.welcome': true,
  'learning.module_complete': true,
  'learning.capstone_reviewed': true,
  'achievement.badge_earned': true,
  'achievement.level_up': true,
  'achievement.certificate': true,
  'achievement.portfolio_published': true,
  'achievement.fellow_granted': true,
  'achievement.capstone_published': true,
  'nudge.portfolio_ready': true,
  'nudge.fellow_eligible': true,
  'learning.weekly_recap': true,
  'learning.daily_reminder': true,
  'lifecycle.d1_never_started': true,
  'lifecycle.d3_never_started': true,
  'lifecycle.d3_started_not_finished': true,
  'lifecycle.streak_broken': true,
  // New learner emails start switched off. The owner turns them on after a dry run.
  'lifecycle.streak_at_risk': false,
  'lifecycle.d7_never_started': false,
  'lifecycle.d14_never_started': false,
  'lifecycle.d30_never_started': false,
  'lifecycle.freeze_used': false,
  'lifecycle.d60_quiet': false,
  'lifecycle.d90_quiet': false,
  'lifecycle.lesson_below_70': false,
  'lifecycle.capstone_draft': false,
  'lifecycle.capstone_changes': false,
  'lifecycle.next_module': false,
  'lifecycle.certificate_followup': false,
  'lifecycle.weekly_digest': false,
  'lifecycle.weekly_next_lesson': false,
  'lifecycle.weekly_interview_question': false,
  'lifecycle.weekly_where_you_stopped': false,
  'lifecycle.weekly_capstone_brief': false,
  'lifecycle.weekly_finished_work': false,
  'lifecycle.weekly_framework': false,
  'lifecycle.weekly_quiz_question': false,
  'lifecycle.weekly_whats_new': false,
  'lifecycle.weekly_keep_writing': false,
  'contact.auto_reply': false,
  // On: it only sends what the owner schedules, and off would pause every campaign.
  'marketing.campaign': true,
  'owner.daily_summary': true,
}

interface StoredSettings {
  globalPause: boolean
  dailyLimit: number
  dailySentCount: number
  /** As saved, including keys this app does not know, so a write can keep them. */
  storedToggles: Record<string, boolean>
  storedSchedules: Partial<EmailDigestSchedules>
}

const NOTHING_STORED: StoredSettings = {
  globalPause: false,
  dailyLimit: 100,
  dailySentCount: 0,
  storedToggles: {},
  storedSchedules: {},
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

/** Reads the saved email settings. Throws when they cannot be read. */
async function readSettings(): Promise<StoredSettings> {
  // Single definition, pinned to UTC to match the SQL functions. See
  // lib/notifications/daily-quota-key.ts and migration 20260908000002.
  const todayKey = currentDailyQuotaKey()
  const { data, error } = await createServiceRoleClient()
    .from('system_settings')
    .select('key, value')
    .in('key', ['email_global_pause', 'email_daily_send_limit', 'email_automations', 'email_digest_schedules', todayKey])
  if (error) throw new Error(`Email settings could not be read: ${error.message}`)

  const rows = new Map((data ?? []).map((row) => [row.key, asRecord(row.value)]))
  return {
    globalPause: Boolean(rows.get('email_global_pause')?.enabled),
    dailyLimit: Number(rows.get('email_daily_send_limit')?.limit) || NOTHING_STORED.dailyLimit,
    dailySentCount: Number(rows.get(todayKey)?.count) || 0,
    storedToggles: (rows.get('email_automations') ?? {}) as Record<string, boolean>,
    storedSchedules: (rows.get('email_digest_schedules') ?? {}) as Partial<EmailDigestSchedules>,
  }
}

/** For live callers: a failed read answers with the built-in values. Never write on top of this. */
async function readSettingsOrDefaults(): Promise<StoredSettings> {
  try {
    return await readSettings()
  } catch {
    return NOTHING_STORED
  }
}

const withEnabled = (storedToggles: Record<string, boolean>): EmailAutomationMeta[] =>
  AUTOMATION_METADATA.map((meta) => ({
    ...meta,
    enabled: meta.isCritical || Boolean(storedToggles[meta.key] ?? DEFAULT_AUTOMATION_TOGGLES[meta.key]),
  }))

const withScheduleDefaults = (stored: Partial<EmailDigestSchedules>): EmailDigestSchedules => ({
  weeklyRecap: { ...DEFAULT_DIGEST_SCHEDULES.weeklyRecap, ...stored.weeklyRecap },
  dailyReminder: { ...DEFAULT_DIGEST_SCHEDULES.dailyReminder, ...stored.dailyReminder },
})

async function saveSetting(key: string, value: unknown): Promise<{ success: boolean; error?: string }> {
  const { error } = await createServiceRoleClient()
    .from('system_settings')
    .upsert({ key, value: value as import('@/lib/supabase').Json, updated_at: new Date().toISOString() })
  return error ? { success: false, error: error.message } : { success: true }
}

/** Emails sent through Resend today, or 0 when Resend cannot say. */
async function fetchResendUsage(): Promise<number> {
  const resendApiKey = process.env.RESEND_API_KEY
  if (!resendApiKey) return 0
  try {
    const res = await fetch('https://api.resend.com/emails', {
      headers: { Authorization: `Bearer ${resendApiKey}` },
      signal: AbortSignal.timeout(EMAIL_HTTP_TIMEOUT_MS),
    })
    if (!res.ok) return 0
    const dailyQuota = res.headers.get('x-resend-daily-quota')
    if (dailyQuota) return parseInt(dailyQuota, 10)
    const data = await res.json()
    return Array.isArray(data?.data) ? data.data.length : 0
  } catch (err) {
    console.error('[EmailAutomationsService] Failed to fetch Resend usage metrics', err)
    return 0
  }
}

export class EmailAutomationsService {
  /**
   * Fetches full Email Automations state from Supabase system_settings.
   */
  public static async getState(): Promise<EmailAutomationsState> {
    const [settings, resendOutboundCount] = await Promise.all([readSettingsOrDefaults(), fetchResendUsage()])
    return {
      globalPause: settings.globalPause,
      dailyLimit: settings.dailyLimit,
      dailySentCount: settings.dailySentCount,
      resendOutboundCount,
      automations: withEnabled(settings.storedToggles),
      digestSchedules: withScheduleDefaults(settings.storedSchedules),
    }
  }

  /**
   * Fetches persisted digest schedules.
   */
  public static async getDigestSchedules(): Promise<EmailDigestSchedules> {
    return withScheduleDefaults((await readSettingsOrDefaults()).storedSchedules)
  }

  /**
   * The switches as saved, for a send that can wait. Throws when they cannot be read, so a
   * pause is never missed because the database was down.
   */
  public static async readSwitches(): Promise<{ globalPause: boolean; automations: EmailAutomationMeta[] }> {
    const { globalPause, storedToggles } = await readSettings()
    return { globalPause, automations: withEnabled(storedToggles) }
  }

  /**
   * Updates digest schedules in system_settings.
   */
  public static async updateDigestSchedule(
    updates: Partial<{ weeklyRecap: Partial<WeeklyRecapSchedule>; dailyReminder: Partial<DailyReminderSchedule> }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { storedSchedules } = await readSettings()
      const current = withScheduleDefaults(storedSchedules)
      return await saveSetting('email_digest_schedules', {
        ...storedSchedules,
        weeklyRecap: { ...current.weeklyRecap, ...updates.weeklyRecap },
        dailyReminder: { ...current.dailyReminder, ...updates.dailyReminder },
      })
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Database update failed' }
    }
  }

  /**
   * Records when a digest last ran. The time is only shown in the admin console: the digests
   * prevent duplicates with their run cursor and idempotency keys, so when the saved times
   * cannot be read, skipping this is safe and writing over them is not.
   */
  public static async recordDigestRun(digestKey: 'weeklyRecap' | 'dailyReminder'): Promise<void> {
    const result = await this.updateDigestSchedule({ [digestKey]: { lastRunAt: new Date().toISOString() } })
    if (!result.success) {
      console.warn(`[EmailAutomationsService.recordDigestRun] Run time not saved: ${result.error}`)
    }
  }

  /**
   * Checks if an individual automation is enabled.
   */
  public static async isAutomationEnabled(key: EmailAutomationKey): Promise<boolean> {
    if (key === 'auth.verify_email' || key === 'auth.password_reset' || key === 'auth.email_change_verify') return true
    const { storedToggles } = await readSettingsOrDefaults()
    return Boolean(withEnabled(storedToggles).find((automation) => automation.key === key)?.enabled)
  }

  /**
   * Checks if global pause is active.
   */
  public static async isGlobalPauseActive(): Promise<boolean> {
    return (await readSettingsOrDefaults()).globalPause
  }

  /**
   * Mutates an automation toggle, global pause, or daily send limit in Supabase.
   */
  public static async updateSetting(
    settingKey: 'toggle' | 'global_pause' | 'daily_limit',
    payload: { automationKey?: EmailAutomationKey; enabled?: boolean; limit?: number }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Written without reading first, so email can be paused while reads are failing.
      if (settingKey === 'global_pause') {
        return await saveSetting('email_global_pause', { enabled: Boolean(payload.enabled) })
      }
      if (settingKey === 'daily_limit') {
        return await saveSetting('email_daily_send_limit', {
          limit: Math.max(10, Math.min(1000, Number(payload.limit) || 100)),
        })
      }
      if (settingKey === 'toggle' && payload.automationKey) {
        const { automationKey } = payload
        if (AUTOMATION_METADATA.find((meta) => meta.key === automationKey)?.isCritical) {
          return { success: false, error: 'Critical authentication emails cannot be disabled.' }
        }
        const { storedToggles } = await readSettings()
        return await saveSetting('email_automations', {
          ...DEFAULT_AUTOMATION_TOGGLES,
          ...storedToggles,
          [automationKey]: Boolean(payload.enabled),
        })
      }

      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Database update failed' }
    }
  }
}
