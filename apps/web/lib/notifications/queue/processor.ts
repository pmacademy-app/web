import type { NotificationPriorityLevel, NotificationChannel, NotificationCategory } from '../types'
import { BROADCAST_EMAIL_CATEGORY, PRIORITY_MATRIX } from '../constants'
import { globalFeatureFlagService } from '../feature-flags/service'
import {
  getBatchUserNotificationPreferences,
  isChannelEnabledByPreferences,
  getResolvedUserNotificationPreferences,
} from '../preferences/defaults'
import type { UserNotificationPreferences } from '../preferences/types'
import { globalPriorityMatrix } from '../priority/matrix'
import { globalProviderRegistry, sendEmailWithFailover } from '../providers'
import type { ProviderSendResult } from '../providers/types'
import { sanitizeStructuredPayload, maskEmailAddress } from '@/lib/monitoring/redaction'
import { renderEmailTemplate } from '../../../emails'
import { tagEmailLinks } from '../email-links'
import { isCancelled, isOnHold, type BroadcastState } from '@/lib/broadcasts/broadcast-state'
import { createServiceRoleClient } from '@/lib/supabase'
import { EmailAutomationsService } from '../automations/service'
import type { EmailAutomationKey } from '../automations/types'
import {
  calculateRetryDelayMinutes,
  isAuthTemplateKey,
  isCriticalTemplateKey,
  scrubbedTemplateVariables,
  scrubTemplateVariablesForDeadLetter,
} from './helpers'
import { classifyProviderFailure, isInvalidRecipient } from '../providers/failure-classification'
import { reserveProviderQuota, releaseProviderQuota } from '../providers/provider-quota'
import { isProviderConfigured, type EmailProviderName } from '../config'
import { log } from '@/lib/monitoring/log'
import { laneFor, regularPriority, usableLaneProviders, msUntilNextRegularDay, MARKETING_SEND_GAP_MS, MARKETING_SENDS_PER_RUN, totalDailyCapacity, type EmailLane, type LaneStep } from '@/lib/notifications/email-lanes'
import { isFrequencyCapped, loadFrequencyHistory, type LearnerEmailHistory } from '@/lib/notifications/frequency-cap'

/** Backoff base used when the admin setting is unavailable or invalid. */
const DEFAULT_RETRY_DELAY_MINUTES = 5

/** Threshold after which a queue item in 'processing' status is considered orphaned. */
export const STALE_PROCESSING_THRESHOLD_MS = 15 * 60 * 1000 // 15 minutes

/** Default bounded concurrency for email queue dispatch. */
export const DEFAULT_DISPATCH_CONCURRENCY = 5

/**
 * Maximum time one batch keeps starting new sends. Kept under the 60 s function
 * limit the cron routes declare (and pg_net's 60 s request timeout), so a run ends
 * on its own instead of being killed mid-send.
 */
export const MAX_BATCH_EXECUTION_MS = 40_000 // 40 seconds

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * The value `email_queue.event_id` holds for an event id. The column is a uuid foreign
 * key, so only a UUID is stored; any other id (most dispatcher ids are strings such as
 * `badge-<user>-<key>`) is stored as null.
 */
function toStoredEventId(eventId: string | undefined): string | null {
  return eventId && UUID_PATTERN.test(eventId) ? eventId : null
}

/**
 * Chains .eq('status', 'processing') if the query builder supports chained filters.
 * Mocks in unit tests that return plain non-builder promises will cleanly proceed without throwing.
 */
function withProcessingStatusGuard<T>(builder: T): T {
  if (builder && typeof (builder as unknown as { eq?: unknown }).eq === 'function') {
    return (builder as unknown as { eq: (col: string, val: string) => T }).eq('status', 'processing')
  }
  return builder
}

/** How long an item waits when a control it needs (quota, suppression read) was unreadable. */
const CONTROL_UNAVAILABLE_RETRY_MS = 5 * 60 * 1000

/**
 * Hands a claimed item back without dispatching it and without spending an attempt.
 *
 * Used when a gate refuses (quota spent) or cannot be evaluated (quota RPC or
 * suppression read failed). The claim already incremented `attempt_count`, so it is
 * put back: a control being down is not a delivery attempt, and it must not walk the
 * item to `max_attempts` and the dead-letter queue.
 */
async function deferQueueItem(
  supabase: ReturnType<typeof createServiceRoleClient>,
  queueId: string,
  attemptCount: number,
  reason: string,
  delayMs: number
): Promise<void> {
  await withProcessingStatusGuard(
    supabase.from('email_queue')
      .update({
        status: 'retrying',
        next_retry_at: new Date(Date.now() + delayMs).toISOString(),
        error_message: reason,
        attempt_count: Math.max(0, attemptCount - 1),
        processing_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', queueId)
  )
}

/** How long the emails of a paused broadcast wait before they are looked at again. */
const PAUSED_BROADCAST_RETRY_MS = 60 * 60 * 1000

interface BroadcastCheck {
  broadcasts: Map<string, BroadcastState>
  preferences: Map<string, UserNotificationPreferences>
}

/**
 * What may have changed since the broadcast emails of a claimed batch were queued: the state of
 * their broadcasts and the choices of their recipients, one query each. Null when either cannot
 * be read. Never rejects: only the broadcast emails wait for the answer, so sign-in and welcome
 * emails in the same batch are not held up by it.
 */
async function loadBroadcastCheck(
  supabase: ReturnType<typeof createServiceRoleClient>,
  rows: Array<Record<string, unknown>>
): Promise<BroadcastCheck | null> {
  const broadcastRows = rows.filter((row) => row.broadcast_id)
  if (broadcastRows.length === 0) return { broadcasts: new Map(), preferences: new Map() }
  try {
    const [broadcasts, preferences] = await Promise.all([
      supabase
        .from('email_broadcasts')
        .select('id, status, recipient_filters')
        .in('id', [...new Set(broadcastRows.map((row) => String(row.broadcast_id)))]),
      getBatchUserNotificationPreferences(supabase, broadcastRows.map((row) => String(row.user_id)), { strict: true }),
    ])
    if (broadcasts.error) return null
    return { broadcasts: new Map((broadcasts.data ?? []).map((row) => [row.id, row])), preferences }
  } catch {
    return null
  }
}

/**
 * The provider options a queued send may carry, picked from its template variables.
 *
 * `template_variables` is template data. It used to be spread whole into the provider
 * call, so any key in it (`headers`, `customHeaders`, `tags`, `fromEmail`, `replyTo`)
 * became a provider option: whoever could put data into a queue row could set the
 * sender or arbitrary mail headers. Only the per-recipient unsubscribe token crosses
 * over; everything else is set here.
 */
export function buildQueueProviderVariables(
  templateVariables: Record<string, unknown>,
  rendered: { subject: string; html: string; text: string }
): Record<string, unknown> {
  // No fromEmail: each provider sends from its own verified sender (providerFromEmail),
  // and nothing in a queue row can choose one.
  const variables: Record<string, unknown> = {
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  }
  const token = templateVariables.unsubscribeToken
  if (typeof token === 'string' && token.trim()) {
    variables.unsubscribeToken = token.trim()
  }
  return variables
}

/**
 * Reserves one send against a provider's daily allowance, the same way the governed
 * gateway does (`lib/email-governance.ts`, step 6), so queued and direct mail draw on
 * ONE per-provider counter. Returns the provider that was charged, or null when both
 * are spent.
 */
async function reserveQueueProviderQuota(
  lane: EmailLane,
  steps: LaneStep[]
): Promise<{ charged: EmailProviderName; prefer: EmailProviderName; laneStart: boolean } | null> {
  // Lanes (lib/notifications/email-lanes.ts): transactional tries Resend (100) then
  // Brevo (300); regular mail tries Brevo up to 280 then Resend up to 70.
  for (const [index, step] of steps.entries()) {
    if (await reserveProviderQuota(step.provider, step.limit)) {
      return { charged: step.provider, prefer: step.provider, laneStart: index === 0 }
    }
  }
  return null
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface EnqueueNotificationParams {
  userId: string
  toEmail: string
  toName?: string
  channel: NotificationChannel
  templateKey: string
  templateVariables: Record<string, unknown>
  eventId?: string
  eventType: string
  category: NotificationCategory
  priorityLevel?: NotificationPriorityLevel
  /** Optional broadcast ID — tags the email_queue row for deduplication and stats. */
  broadcastId?: string
  /**
   * Pre-resolved notification preferences for batch enqueueing to eliminate N+1 queries.
   */
  preloadedPreferences?: UserNotificationPreferences
  /**
   * Logical identity of this message, unique across `email_queue`.
   *
   * When set, duplicate prevention is enforced by a unique index instead of by a
   * SELECT-then-INSERT: concurrent callers race on the insert and exactly one wins.
   * The previous check could not do this — two simultaneous registrations both read
   * "no existing row" and both queued a welcome email, and once two rows existed the
   * `.maybeSingle()` lookup errored, the error was discarded, and every later attempt
   * inserted another copy.
   */
  idempotencyKey?: string
  /** The email is dropped, not sent, if it is still waiting after this moment. */
  expiresAt?: Date
  /**
   * This learner's history from `loadFrequencyHistory`, so a batch job does not read it
   * per learner.
   */
  preloadedHistory?: LearnerEmailHistory
}

/**
 * Why an email was not put in the queue, for callers that must tell "never write to this person"
 * (`suppressed`, `opted_out`) from "try again later" (`check_failed`, `insert_failed`).
 */
export type EnqueueRefusal =
  | 'switched_off'
  | 'paused'
  | 'suppressed'
  | 'opted_out'
  | 'duplicate'
  | 'frequency_capped'
  | 'check_failed'
  | 'insert_failed'

/**
 * Enqueues a notification item into the persistent Supabase database table `email_queue`.
 * Validates Feature Flags, Admin Automations, Global Pause, User Preferences, and Duplicate Prevention.
 */
export async function enqueueNotificationItem(
  params: EnqueueNotificationParams
): Promise<{ success: boolean; queueId?: string; reason?: string; refusal?: EnqueueRefusal; duplicate?: true }> {
  const priorityLevel = params.priorityLevel || 'medium'
  const priorityDef = PRIORITY_MATRIX[priorityLevel]
  const supabase = createServiceRoleClient()

  // 1. Feature Flag Check — read through to the persisted flag set so an admin
  // disabling EMAIL_ENABLED actually stops enqueueing on every serverless instance.
  const emailEnabled = await globalFeatureFlagService.isEnabledAsync('EMAIL_ENABLED')
  if (params.channel === 'email' && !emailEnabled) {
    await recordSkippedEvent(supabase, params, 'email_system_disabled_via_flags')
    return { success: false, refusal: 'switched_off', reason: 'Email system is disabled via Feature Flags' }
  }

  // 2. Admin Automation Toggle Check (Non-critical emails only)
  const isCritical = isCriticalTemplateKey(params.templateKey)
  if (!isCritical) {
    const isAutomationEnabled = await EmailAutomationsService.isAutomationEnabled(params.templateKey as EmailAutomationKey)
    if (!isAutomationEnabled) {
      await recordSkippedEvent(supabase, params, `automation_disabled:${params.templateKey}`)
      return { success: false, refusal: 'switched_off', reason: `Admin email automation for '${params.templateKey}' is disabled` }
    }

    const isGlobalPause = await EmailAutomationsService.isGlobalPauseActive()
    if (isGlobalPause) {
      await recordSkippedEvent(supabase, params, 'global_pause_active')
      return { success: false, refusal: 'paused', reason: 'Global non-critical email pause is active' }
    }
  }

  // 3. Suppression Check (Non-critical emails only)
  //
  // Fails closed: when the read errors we cannot tell whether the address unsubscribed or
  // bounced, so the send is blocked rather than treated as "not suppressed" (CQ-03).
  if (!isCritical && params.channel === 'email' && params.toEmail) {
    let suppressed = false
    let readFailed = false
    try {
      const { data: suppression, error: suppressionError } = await supabase
        .from('email_suppressions')
        .select('id')
        .eq('email', params.toEmail.trim().toLowerCase())
        .maybeSingle()

      if (suppressionError) {
        readFailed = true
      } else {
        suppressed = Boolean(suppression && (suppression as { id: string }).id)
      }
    } catch {
      readFailed = true
    }

    if (readFailed) {
      await recordSkippedEvent(supabase, params, 'suppression_check_failed')
      return { success: false, refusal: 'check_failed', reason: 'Suppression check failed; send blocked' }
    }
    if (suppressed) {
      await recordSkippedEvent(supabase, params, 'email_suppressed')
      return { success: false, refusal: 'suppressed', reason: 'Recipient email address is suppressed' }
    }
  }

  // 4. User Preferences Check
  //
  // Strict read: a failed read must not stand in as the defaults, which would mail a
  // learner who opted out (CQ-03). A missing row still resolves to the defaults.
  const allowBypass = globalPriorityMatrix.evaluatePreferenceBypass(priorityLevel)
  let resolvedPrefs: UserNotificationPreferences | undefined = params.preloadedPreferences
  if (!allowBypass && !isCritical) {
    let userPrefs = params.preloadedPreferences
    if (!userPrefs) {
      try {
        userPrefs = await getResolvedUserNotificationPreferences(supabase, params.userId, { strict: true })
      } catch {
        await recordSkippedEvent(supabase, params, 'preferences_read_failed')
        return { success: false, refusal: 'check_failed', reason: 'Notification preferences read failed; send blocked' }
      }
    }
    resolvedPrefs = userPrefs
    const isAllowed = isChannelEnabledByPreferences(userPrefs, params.category, params.channel)
    if (!isAllowed) {
      await recordSkippedEvent(supabase, params, `user_preference_disabled:${params.category}`)
      return { success: false, refusal: 'opted_out', reason: `User disabled '${params.category}' notifications for channel '${params.channel}'` }
    }
  }

  // 4b. Unsubscribe token (L1)
  //
  // The footer link and the RFC 8058 List-Unsubscribe one-click header both need the
  // recipient's own `unsubscribe_token`, and callers almost never passed it, so most
  // optional mail fell back to the settings page (which needs a sign-in). The
  // preferences row is usually already loaded above (or preloaded by the batch
  // caller); otherwise it is a best-effort read, and a missing token only means the
  // settings-page fallback.
  let templateVariables = params.templateVariables
  if (!isCritical && params.channel === 'email' && typeof templateVariables.unsubscribeToken !== 'string') {
    if (!resolvedPrefs) {
      resolvedPrefs = await getResolvedUserNotificationPreferences(supabase, params.userId).catch(() => undefined)
    }
    const token = resolvedPrefs?.unsubscribeToken
    if (typeof token === 'string' && token.trim()) {
      templateVariables = { ...templateVariables, unsubscribeToken: token.trim() }
    }
  }

  // 4. Idempotency / Duplicate Prevention Check
  //
  // With an `idempotencyKey` the insert below carries it and the unique index decides
  // the race, so no pre-read is needed (or wanted — a pre-read is exactly the part
  // that could not be made concurrency-safe).
  if (params.idempotencyKey) {
    // Intentionally no SELECT here. Fall through to the insert.
  } else if (params.broadcastId) {
    // `.limit(1)` keeps `.maybeSingle()` from erroring once two rows exist; without it
    // the error was discarded and every later attempt inserted another copy (CQ-04).
    try {
      const { data: existingBroadcast, error: broadcastReadError } = await supabase
        .from('email_queue')
        .select('id')
        .eq('broadcast_id', params.broadcastId)
        .eq('user_id', params.userId)
        .limit(1)
        .maybeSingle()

      if (broadcastReadError) {
        log.warn('queue.dedupe_read_failed', { branch: 'broadcast', reason: broadcastReadError.message })
      } else if (existingBroadcast?.id) {
        await recordSkippedEvent(supabase, params, 'duplicate_broadcast_user')
        return { success: false, refusal: 'duplicate', duplicate: true, reason: 'Duplicate notification for broadcast already queued or delivered', queueId: existingBroadcast.id }
      }
    } catch (err) {
      // Fall through to insert
      log.warnException('queue.dedupe_read_failed', err, { branch: 'broadcast' })
    }
  } else if (params.eventId) {
    // `email_queue.event_id` is a uuid column and only a UUID event id is ever stored
    // (see the insert below), so the event id can only narrow the match when it is one.
    // Other ids keep the (user, template, event type) match. Either way `.limit(1)`
    // stops `.maybeSingle()` erroring on two or more rows and falling through to a
    // duplicate insert (CQ-04).
    const storedEventId = toStoredEventId(params.eventId)
    try {
      let existingQuery = supabase
        .from('email_queue')
        .select('id')
        .eq('user_id', params.userId)
        .eq('template_key', params.templateKey)
        .eq('event_type', params.eventType)
      if (storedEventId) {
        existingQuery = existingQuery.eq('event_id', storedEventId)
      }
      const { data: existing, error: eventReadError } = await existingQuery
        .in('status', ['pending', 'processing', 'delivered'])
        .limit(1)
        .maybeSingle()

      if (eventReadError) {
        log.warn('queue.dedupe_read_failed', { branch: 'event', reason: eventReadError.message })
      } else if (existing?.id) {
        await recordSkippedEvent(supabase, params, 'duplicate_event_id')
        return { success: false, refusal: 'duplicate', duplicate: true, reason: 'Duplicate notification event already queued or delivered', queueId: existing.id }
      }
    } catch (err) {
      // Fall through to insert if table query has temporary glitch
      log.warnException('queue.dedupe_read_failed', err, { branch: 'event' })
    }
  }

  // 4c. Per-learner limit on regular email (frequency-cap.ts). Fails closed. Broadcasts are
  //     not refused here: they wait at send time instead.
  const lane = laneFor({ templateKey: params.templateKey, broadcastId: params.broadcastId })
  if (params.channel === 'email' && lane === 'marketing' && !params.broadcastId) {
    let history = params.preloadedHistory
    if (!history) {
      try {
        history = (await loadFrequencyHistory(supabase, [params.userId])).get(params.userId)
      } catch (err) {
        log.warnException('queue.frequency_check_failed', err)
      }
    }
    if (!history) {
      await recordSkippedEvent(supabase, params, 'frequency_check_failed')
      return { success: false, refusal: 'check_failed', reason: 'Email frequency check failed; send blocked' }
    }
    if (isFrequencyCapped(history)) {
      // A repeat of an email already in the history is a duplicate, not a new one over the limit.
      if (params.idempotencyKey && history.emails.some((email) => email.idempotency_key === params.idempotencyKey)) {
        await recordSkippedEvent(supabase, params, 'duplicate_db_constraint')
        return { success: false, refusal: 'duplicate', duplicate: true, reason: 'Duplicate notification already queued or delivered' }
      }
      await recordSkippedEvent(supabase, params, 'frequency_capped')
      return { success: false, refusal: 'frequency_capped', reason: 'Learner has reached the regular email limit' }
    }
  }

  if (params.expiresAt) {
    templateVariables = { ...templateVariables, expiresAt: params.expiresAt.toISOString() }
  }

  // 5. Insert into Supabase email_queue Table
  const now = new Date().toISOString()
  try {
    const { data: inserted, error } = await supabase
      .from('email_queue')
      .insert({
        user_id: params.userId,
        to_email: params.toEmail,
        to_name: params.toName || null,
        template_key: params.templateKey,
        template_variables: (templateVariables as unknown as import('@/lib/supabase').Json),
        event_id: toStoredEventId(params.eventId),
        event_type: params.eventType,
        priority: regularPriority(params.templateKey, params.broadcastId) ?? priorityDef.numericValue,
        status: 'pending',
        attempt_count: 0,
        max_attempts: priorityDef.maxRetries,
        scheduled_at: now,
        created_at: now,
        updated_at: now,
        broadcast_id: params.broadcastId || null,
        idempotency_key: params.idempotencyKey || null,
      })
      .select('id')
      .single()

    const rawInserted = inserted as { id: string } | null
    if (error || !rawInserted) {
      if (error?.code === '23505' || error?.message?.includes('duplicate') || error?.message?.includes('unique')) {
        await recordSkippedEvent(supabase, params, 'duplicate_db_constraint')
        return { success: false, refusal: 'duplicate', duplicate: true, reason: 'Duplicate notification prevented by database unique constraint' }
      }
      return { success: false, refusal: 'insert_failed', reason: `Failed to insert queue record: ${error?.message || 'Unknown error'}` }
    }

    // Near-real-time queue flush for high/critical priority transactional items (e.g. Welcome email)
    if (lane === 'transactional' && (priorityLevel === 'high' || priorityLevel === 'critical') && process.env.NODE_ENV !== 'test') {
      try {
        processEmailQueue(5).catch((err) => {
          log.warnException('queue.background_flush_failed', err)
        })
      } catch {
        // Non-fatal background trigger
      }
    }

    return {
      success: true,
      queueId: rawInserted.id,
    }
  } catch (err) {
    return { success: false, refusal: 'insert_failed', reason: `Database insert exception: ${err instanceof Error ? err.message : 'Unknown'}` }
  }
}

/**
 * Logs an auditable skipped event to notification_events for admin diagnostics.
 */
async function recordSkippedEvent(
  supabase: ReturnType<typeof createServiceRoleClient>,
  params: EnqueueNotificationParams,
  skippedReason: string
): Promise<void> {
  try {
    await supabase.from('notification_events').insert({
      event_type: params.eventType,
      user_id: params.userId,
      // Same exposure as the dead-letter path: this payload spreads template
      // variables, and `toEmail` is stored in full. Redact the variables and mask the
      // recipient — the domain is the part with diagnostic value.
      payload: (sanitizeStructuredPayload({
        templateKey: params.templateKey,
        toEmail: maskEmailAddress(params.toEmail),
        ...params.templateVariables,
      }) as unknown as import('@/lib/supabase').Json),
      channels_notified: [],
      skipped_reason: skippedReason,
      created_at: new Date().toISOString(),
    })
  } catch {
    // Non-fatal logging helper
  }
}

/**
 * Atomically reclaims orphaned or stuck 'processing' queue items whose lease has expired (>15 min).
 * Items with attempt_count >= max_attempts transition to 'dead_letter'.
 * Items with attempt_count < max_attempts transition to 'retrying' with randomized immediate backoff.
 */
export async function reclaimStaleProcessingItems(
  supabase: ReturnType<typeof createServiceRoleClient>,
  staleThresholdMs: number = STALE_PROCESSING_THRESHOLD_MS
): Promise<{ reclaimedCount: number; items: Array<{ id: string; newStatus: string }> }> {
  const staleIntervalSeconds = Math.max(60, Math.floor(staleThresholdMs / 1000))

  // 1. Try atomic PostgreSQL RPC reclaim_stale_processing_items
  try {
    const rpcFn = supabase.rpc as unknown as (
      name: string,
      params: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { message: string } | null }>

    const { data, error } = await rpcFn('reclaim_stale_processing_items', {
      p_stale_interval_seconds: staleIntervalSeconds,
      p_max_reclaim: 50,
    })

    if (!error && Array.isArray(data)) {
      const reclaimed = data as Array<{ id: string; curr_status?: string; new_status?: string; prev_status?: string }>
      const items = reclaimed.map((r) => ({ id: String(r.id), newStatus: String(r.new_status || r.curr_status || 'retrying') }))
      await scrubReclaimedAuthDeadLetters(
        supabase,
        items.filter((item) => item.newStatus === 'dead_letter').map((item) => item.id)
      )
      return {
        reclaimedCount: reclaimed.length,
        items,
      }
    }
  } catch (rpcErr) {
    log.warnException('queue.reclaim_rpc_unavailable', rpcErr, { fallback: 'compare_and_swap' })
  }

  // 2. Degraded fallback using atomic compare-and-swap
  const now = new Date()
  const staleDate = new Date(now.getTime() - staleThresholdMs)
  const staleIso = staleDate.toISOString()
  const nowIso = now.toISOString()

  try {
    const query = supabase
      .from('email_queue')
      .select('id, status, template_key, attempt_count, max_attempts, failed_at')
      .eq('status', 'processing')

    if (typeof (query as unknown as { lte?: unknown }).lte !== 'function') {
      return { reclaimedCount: 0, items: [] }
    }

    const { data: rawStale } = await query
      .lte('processing_at', staleIso)
      .limit(50)

    const staleRows = (rawStale || []) as Array<Record<string, unknown>>
    const reclaimedItems: Array<{ id: string; newStatus: string }> = []

    for (const row of staleRows) {
      const id = String(row.id)
      const attemptCount = Number(row.attempt_count || 1)
      const maxAttempts = Number(row.max_attempts || 3)

      if (attemptCount >= maxAttempts) {
        const { data: updated } = await supabase
          .from('email_queue')
          .update({
            status: 'dead_letter',
            error_message: 'Processing lease expired: max attempts reached',
            failed_at: nowIso,
            processing_at: null,
            updated_at: nowIso,
            // ADR-005: a dead-lettered auth email must not keep its one-time link.
            ...(isAuthTemplateKey(row.template_key)
              ? { template_variables: scrubbedTemplateVariables('dead_letter') }
              : {}),
          })
          .eq('id', id)
          .eq('status', 'processing')
          .select('id')
          .maybeSingle()

        if (updated) {
          reclaimedItems.push({ id, newStatus: 'dead_letter' })
        }
      } else {
        // Random jitter between 0 and 30 seconds
        const jitterMs = Math.floor(Math.random() * 30_000)
        const nextRetryAt = new Date(now.getTime() + jitterMs).toISOString()

        const { data: updated } = await supabase
          .from('email_queue')
          .update({
            status: 'retrying',
            error_message: 'Processing lease expired: reclaimed for retry',
            next_retry_at: nextRetryAt,
            processing_at: null,
            updated_at: nowIso,
          })
          .eq('id', id)
          .eq('status', 'processing')
          .select('id')
          .maybeSingle()

        if (updated) {
          reclaimedItems.push({ id, newStatus: 'retrying' })
        }
      }
    }

    return {
      reclaimedCount: reclaimedItems.length,
      items: reclaimedItems,
    }
  } catch (fallbackErr) {
    log.exception('queue.reclaim_fallback_failed', fallbackErr)
    return { reclaimedCount: 0, items: [] }
  }
}

/**
 * Scrubs auth rows that `reclaim_stale_processing_items` just moved to `dead_letter`.
 *
 * The RPC updates the rows in SQL and cannot drop `template_variables` itself, so the
 * one-time link would otherwise stay on the dead-lettered row (ADR-005). Best effort: a
 * failure is logged and the reclaim result stands; the owner-run scrub SQL
 * (20261113000001_scrub_dead_letter_auth_links) catches anything left behind.
 */
async function scrubReclaimedAuthDeadLetters(
  supabase: ReturnType<typeof createServiceRoleClient>,
  deadLetteredIds: string[]
): Promise<void> {
  if (deadLetteredIds.length === 0) return
  try {
    const { error } = await supabase
      .from('email_queue')
      .update({ template_variables: scrubbedTemplateVariables('dead_letter') })
      .in('id', deadLetteredIds)
      .like('template_key', 'auth.%')
      .eq('status', 'dead_letter')
    if (error) {
      log.warn('queue.reclaim_dead_letter_scrub_failed', { count: deadLetteredIds.length })
    }
  } catch (scrubErr) {
    log.warnException('queue.reclaim_dead_letter_scrub_failed', scrubErr, { count: deadLetteredIds.length })
  }
}

/**
 * Executes async tasks over an array of items with bounded concurrency and deadline.
 *
 * Returns the items it never started as `unstarted`, so the caller can hand them
 * back to the queue. Those rows were already claimed (status 'processing', attempt
 * counted); left alone they would sit until the 15 minute lease expired and could be
 * dead-lettered without a single send attempt.
 */
async function mapConcurrent<T, R>(
  items: T[],
  limit: number,
  deadlineMs: number,
  fn: (item: T) => Promise<R>
): Promise<{ results: R[]; unstarted: T[] }> {
  const results: R[] = []
  let nextIndex = 0
  let deadlineHit = false
  const startTime = Date.now()

  async function worker() {
    while (nextIndex < items.length) {
      if (deadlineHit || Date.now() - startTime > deadlineMs) {
        if (!deadlineHit) log.warn('queue.dispatch_deadline_exceeded', { deadlineMs, dispatched: results.length })
        deadlineHit = true
        break
      }
      const currentIndex = nextIndex++
      const item = items[currentIndex]
      try {
        const res = await fn(item)
        results.push(res)
      } catch (err) {
        log.exception('queue.worker_item_failed', err)
      }
    }
  }

  const workerCount = Math.min(Math.max(1, limit), items.length)
  const workers = Array.from({ length: workerCount }, () => worker())
  await Promise.all(workers)
  return { results, unstarted: items.slice(nextIndex) }
}

/**
 * Configuration options for bounded multi-batch queue draining.
 */
export interface ProcessEmailQueueOptions {
  /** Maximum number of sequential batches to drain in one invocation (default 1). */
  maxBatches?: number
  /** Safety timeout in milliseconds to prevent exceeding serverless deadlines (default 60,000ms). */
  maxExecutionMs?: number
}

export type ProcessEmailQueueResult = {
  processed: number
  delivered: number
  failed: number
  suppressed: number
  skipped: number
  reclaimed: number
}

/** What the batches of one run share: the marketing spacing and who is already being mailed. */
interface QueueRun {
  marketingStarted: number
  lastMarketingSendAt: number
  marketingChain: Promise<void>
  /** Learners getting a regular email in this run, so a second one is not sent alongside. */
  learnersHandled: Set<string>
}

const newQueueRun = (): QueueRun => ({
  marketingStarted: 0,
  lastMarketingSendAt: 0,
  marketingChain: Promise.resolve(),
  learnersHandled: new Set(),
})

/** A regular email over the learner's limit is given up after waiting this long. */
const MAX_FREQUENCY_WAIT_MS = 7 * 24 * 60 * 60 * 1000

/** Queue priorities that are worth nothing a day later: skipped when over the limit. */
const SKIP_WHEN_CAPPED = new Set([11, 12, 14])

/**
 * Processes a single batch of pending emails from the persistent Supabase `email_queue`.
 */
async function processSingleBatch(
  batchSize: number = 50,
  shouldReclaim: boolean = true,
  dispatchDeadlineMs: number = MAX_BATCH_EXECUTION_MS,
  run: QueueRun = newQueueRun()
): Promise<ProcessEmailQueueResult> {
  // Check Global Queue Processing Feature Flag (persisted, not per-process default)
  const processingEnabled = await globalFeatureFlagService.isEnabledAsync('QUEUE_PROCESSING_ENABLED')
  if (!processingEnabled) {
    return { processed: 0, delivered: 0, failed: 0, suppressed: 0, skipped: 0, reclaimed: 0 }
  }

  const supabase = createServiceRoleClient()

  // 0. B6: Reclaim stale 'processing' items whose execution lease expired (>15 min)
  let reclaimedCount = 0
  if (shouldReclaim) {
    try {
      const reclaimResult = await reclaimStaleProcessingItems(supabase)
      reclaimedCount = reclaimResult.reclaimedCount
      if (reclaimedCount > 0) {
        log.info('queue.stale_items_reclaimed', { reclaimedCount })
      }
    } catch (reclaimErr) {
      log.warnException('queue.stale_reclaim_check_failed', reclaimErr)
    }
  }

  let claimedRows: Array<Record<string, unknown>> = []

  // 1. Atomic PostgreSQL Row Claiming via RPC (FOR UPDATE SKIP LOCKED)
  try {
    const { data, error } = await supabase.rpc('claim_email_queue_items', { p_batch_size: batchSize })
    if (error || !data) {
      // The atomic RPC is the supported path. Falling back here is a degraded mode that
      // means a migration is missing, so make it loud instead of silently limping.
      log.warn('queue.claim_rpc_unavailable', {
        fallback: 'sequential_claim',
        // The driver message is redacted by the logger before it is emitted; it
        // used to reach the platform log verbatim, and a PostgREST error can carry
        // connection details.
        reason: error?.message,
      })
      try {
        const { logErrorReport } = await import('@/lib/monitoring/logger')
        await logErrorReport({
          domain: 'queue',
          kind: 'config_missing',
          operation: 'queue.claim_rpc_unavailable',
          summary: 'Queue claim RPC is unavailable; using the non-atomic fallback claim',
          nextAction:
            'Apply the pending database migration that creates claim_email_queue_items. Until then queue claiming is not concurrency-safe.',
          details: { error: error?.message || 'unknown error' },
        })
      } catch {
        // Non-fatal logging fallback
      }

      const nowIso = new Date().toISOString()
      const { data: rawRows } = await supabase
        .from('email_queue')
        .select('*')
        .in('status', ['pending', 'retrying'])
        .lte('scheduled_at', nowIso)
        // Mirrors the RPC's predicate: a row still inside its backoff window is not
        // claimable, no matter what its status says.
        .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`)
        .order('priority', { ascending: true })
        .order('scheduled_at', { ascending: true })
        .limit(batchSize)

      // Claim row-by-row with a compare-and-swap on status, and increment
      // attempt_count the way the RPC does. The previous bulk update did neither: a
      // permanently failing item never advanced its attempt count, so it never reached
      // max_attempts and retried forever, burning a provider call every cycle.
      for (const row of (rawRows || []) as Array<Record<string, unknown>>) {
        const currentAttempts = Number(row.attempt_count || 0)
        const { data: claimedRow } = await supabase
          .from('email_queue')
          .update({
            status: 'processing',
            processing_at: nowIso,
            attempt_count: currentAttempts + 1,
            updated_at: nowIso,
          })
          .eq('id', String(row.id))
          .in('status', ['pending', 'retrying'])
          .select('*')
          .maybeSingle()

        // Only rows we actually won are ours to process; anything else was claimed
        // concurrently and must be left alone.
        if (claimedRow) claimedRows.push(claimedRow as Record<string, unknown>)
      }
    } else {
      claimedRows = data as Array<Record<string, unknown>>
    }
  } catch (err) {
    log.exception('queue.claim_failed', err)
    return { processed: 0, delivered: 0, failed: 0, suppressed: 0, skipped: 0, reclaimed: reclaimedCount }
  }

  if (claimedRows.length === 0) {
    return { processed: 0, delivered: 0, failed: 0, suppressed: 0, skipped: 0, reclaimed: reclaimedCount }
  }

  // UPDATE ... RETURNING does not keep the claim's order, so it is restored here.
  claimedRows = [...claimedRows].sort(
    (a, b) =>
      Number(a.priority ?? 0) - Number(b.priority ?? 0) ||
      String(a.scheduled_at ?? '').localeCompare(String(b.scheduled_at ?? ''))
  )

  const automationsState = await EmailAutomationsService.getState()

  // Admin-configured retry backoff. `retryDelayMinutes` is persisted by the Settings
  // workspace and previously had no runtime consumer — the backoff base was hardcoded.
  let retryDelayMinutes = DEFAULT_RETRY_DELAY_MINUTES
  try {
    const { SettingsService } = await import('@/lib/settings/system-settings-service')
    const emailSettings = await SettingsService.getEmailSettings()
    if (Number.isFinite(emailSettings.retryDelayMinutes) && emailSettings.retryDelayMinutes > 0) {
      retryDelayMinutes = emailSettings.retryDelayMinutes
    }
  } catch {
    // Settings unavailable — keep the documented default rather than wedging the queue.
  }

  let deliveredCount = 0
  let failedCount = 0
  let suppressedCount = 0
  let skippedCount = 0

  // B6: Bounded dispatch concurrency (configurable 1..10, default 5) with 90s deadline
  let concurrency = DEFAULT_DISPATCH_CONCURRENCY
  const envConcurrency = Number(process.env.QUEUE_DISPATCH_CONCURRENCY)
  if (Number.isFinite(envConcurrency) && envConcurrency > 0) {
    concurrency = Math.min(10, Math.max(1, Math.floor(envConcurrency)))
  }

  // Set once the daily-quota RPC fails in this batch; every later optional item is
  // deferred without calling it again.
  let quotaGateUnavailable = false

  // Marketing spacing (email-lanes.ts): sends leave one at a time, MARKETING_SEND_GAP_MS
  // apart, even though the batch dispatches several items in parallel.
  const takeMarketingSlot = (): Promise<void> => {
    const slot = run.marketingChain.then(async () => {
      const wait = run.lastMarketingSendAt + MARKETING_SEND_GAP_MS - Date.now()
      if (run.lastMarketingSendAt > 0 && wait > 0) await sleep(wait)
      run.lastMarketingSendAt = Date.now()
    })
    run.marketingChain = slot.catch(() => undefined)
    return slot
  }

  // Providers that refused a regular reservation in this batch: no point asking again.
  const refusedForRegular = new Set<EmailProviderName>()

  // Read once, and only if the batch holds a regular email. Null when it cannot be read.
  let historyRead: Promise<Map<string, LearnerEmailHistory> | null> | null = null
  const loadHistory = () =>
    (historyRead ??= loadFrequencyHistory(
      supabase,
      claimedRows
        .filter((row) => regularPriority(String(row.template_key), row.broadcast_id as string | null) !== null || Number(row.priority) >= 10)
        .map((row) => String(row.user_id))
    ).catch((err) => {
      log.warnException('queue.frequency_check_failed', err)
      return null
    }))

  const broadcastCheck = loadBroadcastCheck(supabase, claimedRows)

  type Outcome = 'delivered' | 'failed' | 'suppressed' | 'skipped'
  const dispatchRow = async (rawItem: Record<string, unknown>, holdLearner: (userId: string) => void): Promise<Outcome> => {
      const queueId = String(rawItem.id)
      const userId = String(rawItem.user_id)
      const toEmail = String(rawItem.to_email)
      const toName = rawItem.to_name ? String(rawItem.to_name) : undefined
      const templateKey = String(rawItem.template_key)
      const templateVariables = (rawItem.template_variables || {}) as Record<string, unknown>
      const attemptCount = Number(rawItem.attempt_count || 1)
      const maxAttempts = Number(rawItem.max_attempts || 3)

      const broadcastId = rawItem.broadcast_id ? String(rawItem.broadcast_id) : null

      const isCritical = isCriticalTemplateKey(templateKey)
      const lane = laneFor({
        templateKey,
        priority: typeof rawItem.priority === 'number' ? rawItem.priority : Number(rawItem.priority ?? NaN),
        broadcastId,
      })

      // A. An email whose moment has passed is dropped before it uses a slot or any quota.
      const expiresAt = Date.parse(String(templateVariables.expiresAt ?? ''))
      if (expiresAt <= Date.now()) {
        await updateItemSkipped(supabase, queueId, 'expired')
        return 'skipped'
      }

      // A00. What changed after a broadcast email was queued. A cancelled broadcast ends it, a
      //      paused one keeps it waiting, and a learner who opted out does not get it.
      if (broadcastId) {
        const check = await broadcastCheck
        if (!check) {
          await deferQueueItem(supabase, queueId, attemptCount, 'Broadcast check unavailable', CONTROL_UNAVAILABLE_RETRY_MS)
          return 'skipped'
        }
        const broadcast = check.broadcasts.get(broadcastId)
        if (broadcast && isCancelled(broadcast)) {
          await updateItemSkipped(supabase, queueId, 'broadcast_cancelled')
          return 'skipped'
        }
        if (broadcast && isOnHold(broadcast)) {
          await deferQueueItem(supabase, queueId, attemptCount, 'Broadcast is paused', PAUSED_BROADCAST_RETRY_MS)
          return 'skipped'
        }
        const preferences = check.preferences.get(userId)
        if (preferences && !isChannelEnabledByPreferences(preferences, BROADCAST_EMAIL_CATEGORY, 'email')) {
          await updateItemSkipped(supabase, queueId, 'opted_out')
          return 'skipped'
        }
      }

      // A1. Check Global Pause (Optional emails only)
      if (!isCritical && automationsState.globalPause) {
        await updateItemSkipped(supabase, queueId, 'global_pause_active')
        return 'skipped'
      }

      // B. Check Individual Automation Setting (Optional emails only)
      if (!isCritical) {
        const isEnabled = await EmailAutomationsService.isAutomationEnabled(templateKey as EmailAutomationKey)
        if (!isEnabled) {
          await updateItemSkipped(supabase, queueId, `automation_disabled:${templateKey}`)
          return 'skipped'
        }
      }

      // C. Check Suppression (Optional emails only; critical auth emails bypass suppression)
      //
      // Lowercased to match how suppressions are written (webhooks, unsubscribe), and
      // fails closed: when the read errors we cannot tell whether the address
      // unsubscribed or bounced, so the item waits rather than being sent (same rule as
      // enqueue, CQ-03).
      if (!isCritical) {
        let suppressed = false
        let readFailed = false
        try {
          const { data: suppression, error: suppressionError } = await supabase
            .from('email_suppressions')
            .select('id')
            .eq('email', toEmail.trim().toLowerCase())
            .maybeSingle()
          if (suppressionError) readFailed = true
          else suppressed = Boolean(suppression)
        } catch {
          readFailed = true
        }

        if (readFailed) {
          log.warn('queue.suppression_check_failed', { queueId, gated: true })
          await deferQueueItem(supabase, queueId, attemptCount, 'Suppression check unavailable', CONTROL_UNAVAILABLE_RETRY_MS)
          return 'skipped'
        }
        if (suppressed) {
          await withProcessingStatusGuard(
            supabase.from('email_queue')
              .update({ status: 'suppressed', skipped_reason: 'email_suppressed', updated_at: new Date().toISOString() })
              .eq('id', queueId)
          )
          return 'suppressed'
        }
      }

      // C1. The learner's limit on regular email, checked again now: two emails queued at
      //     the same moment both passed the check at queue time.
      // shortcut: the queue and broadcast crons can overlap, so two runs may each send this
      // learner one email. Needs a database lock if that ever shows up.
      const priority = lane === 'marketing' ? (regularPriority(templateKey, broadcastId) ?? 15) : undefined
      if (priority !== undefined && !isCritical) {
        const history = (await loadHistory())?.get(userId)
        if (!history) {
          await deferQueueItem(supabase, queueId, attemptCount, 'Frequency check unavailable', CONTROL_UNAVAILABLE_RETRY_MS)
          return 'skipped'
        }
        // No await between this check and the add: parallel rows of one learner see each other.
        const isOverLimit = (handledToday: boolean) =>
          isFrequencyCapped(history, new Date(), { deliveredOnly: true, excludeId: queueId, handledToday })
        // Another email to this learner is on its way but may still fail, so this one waits.
        if (run.learnersHandled.has(userId) && !isOverLimit(false) && isOverLimit(true)) {
          await deferQueueItem(supabase, queueId, attemptCount, 'Another email to this learner is being sent', CONTROL_UNAVAILABLE_RETRY_MS)
          return 'skipped'
        }
        if (isOverLimit(false)) {
          const waited = Date.now() - Date.parse(String(rawItem.created_at ?? ''))
          if (SKIP_WHEN_CAPPED.has(priority) || waited > MAX_FREQUENCY_WAIT_MS) {
            await updateItemSkipped(supabase, queueId, 'frequency_capped')
          } else {
            await deferQueueItem(supabase, queueId, attemptCount, 'Learner email limit reached', msUntilNextRegularDay())
          }
          return 'skipped'
        }
        run.learnersHandled.add(userId)
        holdLearner(userId)
      }

      // C2. Marketing is spaced out: at most MARKETING_SENDS_PER_RUN per run. The rest go
      //     back to the queue untouched (attempt returned). Only rows that would really be
      //     sent take a slot.
      const steps = usableLaneProviders(lane, isProviderConfigured, priority)
      const deferForDailyCap = () =>
        deferQueueItem(
          supabase,
          queueId,
          attemptCount,
          lane === 'marketing' ? 'Marketing daily cap reached' : 'All provider quotas exhausted',
          lane === 'marketing' ? msUntilNextRegularDay() : 60 * 60 * 1000
        )
      if (lane === 'marketing') {
        if (steps.every((step) => refusedForRegular.has(step.provider))) {
          await deferForDailyCap()
          return 'skipped'
        }
        if (run.marketingStarted >= MARKETING_SENDS_PER_RUN) {
          await deferQueueItem(supabase, queueId, attemptCount, 'Marketing send spacing', 60 * 1000)
          return 'skipped'
        }
        run.marketingStarted++
      }
      const returnSlot = () => {
        if (lane === 'marketing') run.marketingStarted--
      }

      // D. Render Template
      let renderedHtml = ''
      let renderedText = ''
      let subject = ''
      try {
        let rendered = await renderEmailTemplate(templateKey, templateVariables)
        if (!isCritical) rendered = tagEmailLinks(rendered, queueId)
        renderedHtml = rendered.html
        renderedText = rendered.text
        subject = rendered.subject
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Template render failure'
        await handlePermanentFailure(supabase, queueId, userId, templateKey, templateVariables, `Template Render Error: ${errorMsg}`, attemptCount)
        return 'failed'
      }

      // E. Dispatch through failover helper
      //
      // Criticality drives the ambiguous-timeout failover policy: a critical mail blocks
      // the learner without it, so it prefers delivery and fails over even on a timeout. Every other queued template (welcome, achievement,
      // recap, broadcast) prefers avoiding a duplicate — the queue retries the same
      // item later instead. The idempotency key is stable across those retries so a
      // Resend attempt cannot duplicate on retry.

      // E0. Per-provider quota, reserved BEFORE dispatch and given back when no provider
      //     accepted the message, exactly as the governed gateway does. The queue used
      //     to dispatch without touching this counter, so queued and direct mail each
      //     believed they had the whole provider allowance to themselves.
      // Regular mail only: a counter that failed sends can fill must never hold back important
      // mail, which the provider counters already limit.
      const needsGlobalQuota = lane === 'marketing' && !isCritical && attemptCount <= 1
      if (needsGlobalQuota && quotaGateUnavailable) {
        returnSlot()
        await deferQueueItem(supabase, queueId, attemptCount, 'Daily quota check unavailable', CONTROL_UNAVAILABLE_RETRY_MS)
        return 'skipped'
      }

      const reservation = await reserveQueueProviderQuota(lane, steps)
      if (!reservation) {
        // Regular mail rolls over to the next UTC day; transactional retries in an hour.
        if (lane === 'marketing') for (const step of steps) refusedForRegular.add(step.provider)
        returnSlot()
        await deferForDailyCap()
        return 'skipped'
      }

      // E1. Global daily send quota (regular email), checked BEFORE dispatch.
      //
      // Fails closed. It used to treat an RPC error (`hasQuota` undefined) and a thrown
      // exception as "quota available", so a database fault turned the daily cap off.
      // Now the item goes back to the queue untouched, and the rest of the batch skips
      // the RPC and does the same.
      //
      // The counter is never given back, so it rises only once a provider reservation
      // exists. Counted once per item, on its first attempt. A retry after a provider
      // failure or a reclaimed lease was already counted, and counting it again let failing
      // sends eat the day's allowance. A deferral gives its attempt back, so a deferred
      // item is checked again next time.
      if (needsGlobalQuota) {
        let quotaAvailable = false
        try {
          // The per-provider lanes are the real limits (email-lanes.ts). This global
          // ceiling never sits below their combined capacity, so the admin setting can
          // raise it but cannot silently cut the lanes' allowance.
          const globalCeiling = Math.max(automationsState.dailyLimit, totalDailyCapacity())
          const { data: hasQuota, error: quotaError } = await supabase.rpc('increment_daily_email_quota', { p_limit: globalCeiling })
          if (quotaError) {
            quotaGateUnavailable = true
          } else {
            quotaAvailable = hasQuota === true
          }
        } catch (quotaErr) {
          quotaGateUnavailable = true
          log.warnException('queue.daily_quota_check_failed', quotaErr, { gated: true })
        }

        if (!quotaAvailable) {
          await releaseProviderQuota(reservation.charged)
          returnSlot()
          if (quotaGateUnavailable) {
            log.warn('queue.daily_quota_unavailable', { queueId, gated: true })
            await deferQueueItem(supabase, queueId, attemptCount, 'Daily quota check unavailable', CONTROL_UNAVAILABLE_RETRY_MS)
          } else {
            await deferQueueItem(supabase, queueId, attemptCount, 'Daily email send quota reached', lane === 'marketing' ? msUntilNextRegularDay() : 60 * 60 * 1000)
          }
          return 'skipped'
        }
      }

      // A fixed gap between marketing sends, one after another, rather than a burst.
      if (lane === 'marketing') await takeMarketingSlot()

      const sendResult = await sendEmailWithFailover(
        {
          recipient: { userId, email: toEmail, name: toName },
          channel: 'email',
          templateKey,
          templateVersion: 1,
          variables: buildQueueProviderVariables(templateVariables, {
            subject,
            html: renderedHtml,
            text: renderedText,
          }),
          criticality: isCritical ? 'critical' : 'standard',
          idempotencyKey: `queue:${queueId}`,
        },
        globalProviderRegistry,
        reservation.prefer,
        // Fall back only from the lane's first provider: never for marketing (a failover
        // would skip the other provider's ceiling), and never back onto a provider whose
        // daily allowance is already spent.
        { allowFailover: lane !== 'marketing' && reservation.laneStart }
      )

      if (!sendResult.success) {
        await releaseProviderQuota(reservation.charged)
      }

      if (sendResult.success) {
        const markDelivered = () => withProcessingStatusGuard(
          supabase.from('email_queue')
            .update({
              status: 'delivered',
              delivered_at: new Date().toISOString(),
              resend_id: sendResult.externalId || null,
              provider: sendResult.provider || null,
              provider_attempts: (serializeAttempts(sendResult.attempts) as unknown as import('@/lib/supabase').Json),
              processing_at: null,
              updated_at: new Date().toISOString(),
              // ADR-005: the link has been sent, so the row no longer needs it.
              ...(isAuthTemplateKey(templateKey)
                ? { template_variables: scrubbedTemplateVariables('delivered') }
                : {}),
            })
            .eq('id', queueId)
        )
        // A row left as processing is claimed again and mailed twice, so a failed write gets one retry.
        let { error: markError } = await markDelivered()
        if (markError) ({ error: markError } = await markDelivered())
        if (markError) {
          const { logSystemError } = await import('@/lib/monitoring/logger')
          await logSystemError({
            severity: 'error',
            category: 'email',
            operation: 'queue_mark_delivered',
            message: `Email ${queueId} was sent but could not be marked delivered; it may be sent again: ${markError.message}`,
          })
        }

        return 'delivered'
      }

      // B6: Distinguish permanent provider rejections (400 bad request, 401, 403, 422)
      // from transient failures. Permanent rejections route directly to dead_letter.
      //
      // Classify on the provider's own `providerCode`, NOT its human-readable `error`.
      // Brevo reports credit exhaustion as an ordinary HTTP 400 whose body is
      // `{"code":"not_enough_credits"}` with no `message`, so `error` degrades to a
      // bare "HTTP 400 error from Brevo" — no capacity keyword — while `providerCode`
      // carries the signal. Reading `error` here classified that transient exhaustion
      // as a permanent 400 and dead-lettered mail that should have been retried once
      // credits refreshed. `providerCode` falls back to `error` when absent, so no
      // signal is lost for providers/attempts that only populate `error`.
      const classifyAttempt = (a: ProviderSendResult) =>
        classifyProviderFailure(a.statusCode, a.providerCode ?? a.error)
      const isPermanent = Boolean(
        sendResult.attempts?.some((a) => classifyAttempt(a) === 'permanent') ||
          (sendResult.attempts?.length === 1 && classifyAttempt(sendResult.attempts[0]) === 'permanent')
      )

      if (isPermanent) {
        await handlePermanentFailure(
          supabase,
          queueId,
          userId,
          templateKey,
          templateVariables,
          sendResult.error || 'Permanent provider rejection',
          attemptCount,
          {
            provider: sendResult.provider,
            attempts: sendResult.attempts,
          }
        )
        if (sendResult.attempts?.some((a) => isInvalidRecipient(a.statusCode, a.providerCode ?? a.error))) {
          await blockInvalidAddress(supabase, queueId, toEmail)
        }
      } else {
        await handleRetryableFailure(
          supabase,
          queueId,
          sendResult.error || 'Provider send failed',
          attemptCount,
          maxAttempts,
          {
            userId,
            templateKey,
            templateVariables,
            provider: sendResult.provider,
            attempts: sendResult.attempts,
            retryDelayMinutes,
          }
        )
      }

      return 'failed'
  }

  const { results: outcomes, unstarted } = await mapConcurrent(
    claimedRows,
    concurrency,
    dispatchDeadlineMs,
    async (rawItem) => {
      let held: string | null = null
      let outcome: Outcome | undefined
      try {
        outcome = await dispatchRow(rawItem, (userId) => {
          held = userId
        })
        return outcome
      } finally {
        // A send that did not happen does not use up the learner's day.
        if (held && outcome !== 'delivered') run.learnersHandled.delete(held)
      }
    }
  )

  for (const outcome of outcomes) {
    if (outcome === 'delivered') deliveredCount++
    else if (outcome === 'failed') failedCount++
    else if (outcome === 'suppressed') suppressedCount++
    else if (outcome === 'skipped') skippedCount++
  }

  // Rows claimed but never started because the deadline hit: give the attempt back
  // and retry them shortly, rather than letting the lease reclaim dead-letter them.
  for (const row of unstarted) {
    try {
      await deferQueueItem(
        supabase,
        String(row.id),
        Number(row.attempt_count || 1),
        'Batch deadline reached before dispatch',
        60_000
      )
      skippedCount++
    } catch (err) {
      log.exception('queue.defer_unstarted_failed', err, { queueId: String(row.id) })
    }
  }

  // Operational Alert: repeated provider failures in a single batch
  if (failedCount >= 5) {
    try {
      // Awaited: on a serverless runtime an un-awaited log can be dropped when the
      // invocation ends, and this is the alert that says the provider is failing (CQ-13).
      const { logSystemError } = await import('@/lib/monitoring/logger')
      await logSystemError({
        severity: 'error',
        category: 'queue',
        operation: 'email.repeated_provider_failures',
        message: `High batch failure rate: ${failedCount} of ${claimedRows.length} email dispatches failed in single batch`,
        details: { failedCount, batchSize: claimedRows.length },
      })
    } catch {
      // Non-fatal logger fallback
    }
  }

  return {
    processed: claimedRows.length,
    delivered: deliveredCount,
    failed: failedCount,
    suppressed: suppressedCount,
    skipped: skippedCount,
    reclaimed: reclaimedCount,
  }
}

/**
 * Processes pending emails from the persistent Supabase `email_queue`.
 * Claims rows atomically using PostgreSQL RPC claim_email_queue_items(batchSize).
 * Supports bounded multi-batch draining via `options.maxBatches` and `options.maxExecutionMs`.
 */
export async function processEmailQueue(
  batchSize: number = 50,
  options?: ProcessEmailQueueOptions
): Promise<ProcessEmailQueueResult> {
  const maxBatches = Math.max(1, Math.min(20, options?.maxBatches || 1))
  const maxExecutionMs = options?.maxExecutionMs || 60_000

  // Single-batch execution fast path (default)
  if (maxBatches === 1) {
    return processSingleBatch(batchSize, true)
  }

  const startTime = Date.now()
  const run = newQueueRun()
  let totalProcessed = 0
  let totalDelivered = 0
  let totalFailed = 0
  let totalSuppressed = 0
  let totalSkipped = 0
  let totalReclaimed = 0

  for (let batchIndex = 0; batchIndex < maxBatches; batchIndex++) {
    if (Date.now() - startTime > maxExecutionMs) {
      log.warn('queue.drain_deadline_exceeded', { batchIndex, maxBatches, elapsedMs: Date.now() - startTime })
      break
    }

    // Each batch may only use what is left of the run's budget, so a late batch
    // cannot push the whole run past the function limit.
    const remainingMs = maxExecutionMs - (Date.now() - startTime)
    const batchDeadlineMs = Math.max(5_000, Math.min(MAX_BATCH_EXECUTION_MS, remainingMs))
    const batchResult = await processSingleBatch(batchSize, batchIndex === 0, batchDeadlineMs, run)
    totalProcessed += batchResult.processed
    totalDelivered += batchResult.delivered
    totalFailed += batchResult.failed
    totalSuppressed += batchResult.suppressed
    totalSkipped += batchResult.skipped
    totalReclaimed += batchResult.reclaimed

    // If fewer items were processed than the batch size, the queue has been drained
    // Past the spacing limit another batch would only claim and hand back marketing rows.
    if (batchResult.processed < batchSize || run.marketingStarted >= MARKETING_SENDS_PER_RUN) {
      break
    }
  }

  // Operational Alert: Check for unexpected queue backlog growth
  try {
    const supabase = createServiceRoleClient()
    const { count, error } = await supabase
      .from('email_queue')
      .select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'retrying'])
      .lte('scheduled_at', new Date().toISOString())

    if (!error && typeof count === 'number' && count > 200) {
      log.warn('queue.backlog_growth_detected', { backlogCount: count })
      const { logSystemError } = await import('@/lib/monitoring/logger')
      await logSystemError({
        severity: 'warning',
        category: 'queue',
        operation: 'queue_backlog_growth',
        message: `Email queue backlog has grown to ${count} unprocessed items`,
        details: { backlogCount: count, totalProcessed },
      })
    }
  } catch {
    // Non-fatal telemetry check
  }

  return {
    processed: totalProcessed,
    delivered: totalDelivered,
    failed: totalFailed,
    suppressed: totalSuppressed,
    skipped: totalSkipped,
    reclaimed: totalReclaimed,
  }
}

async function updateItemSkipped(
  supabase: ReturnType<typeof createServiceRoleClient>,
  queueId: string,
  reason: string
): Promise<void> {
  await withProcessingStatusGuard(
    supabase.from('email_queue')
      .update({ status: 'skipped', skipped_reason: reason, processing_at: null, updated_at: new Date().toISOString() })
      .eq('id', queueId)
  )
}

/**
 * Context carried alongside a failure so the resulting queue row, dead-letter record
 * and system error can answer "which user, which template, which provider?".
 */
interface QueueFailureContext {
  userId: string
  templateKey: string
  templateVariables: Record<string, unknown>
  provider?: string
  attempts?: ProviderSendResult[]
  /** Admin-configured backoff base, in minutes. */
  retryDelayMinutes?: number
}

/** Flattens provider attempts into a JSON-serializable audit trail. */
function serializeAttempts(attempts?: ProviderSendResult[]): Array<Record<string, unknown>> {
  return (attempts || []).map((a) => ({
    provider: a.providerName,
    success: a.success,
    statusCode: a.statusCode ?? null,
    error: a.error ?? null,
    externalId: a.externalId ?? null,
    timestamp: a.timestamp,
  }))
}

async function handleRetryableFailure(
  supabase: ReturnType<typeof createServiceRoleClient>,
  queueId: string,
  errorMessage: string,
  attemptCount: number,
  maxAttempts: number,
  context: QueueFailureContext
): Promise<void> {
  const now = new Date()
  // Exponential backoff on the admin-configured base with bounded jitter and ceiling.
  const backoffBase = context.retryDelayMinutes && context.retryDelayMinutes > 0
    ? context.retryDelayMinutes
    : DEFAULT_RETRY_DELAY_MINUTES
  const nextRetryMinutes = calculateRetryDelayMinutes(attemptCount, backoffBase)
  const nextRetryAt = new Date(now.getTime() + nextRetryMinutes * 60 * 1000).toISOString()

  if (attemptCount >= maxAttempts) {
    // Previously this passed empty strings for user/template and an empty variables
    // object, so every dead-lettered email lost the identity of who it was for and
    // what it was — making it impossible to answer "which user was affected?" or to
    // re-render the message for a replay.
    await handlePermanentFailure(
      supabase,
      queueId,
      context.userId,
      context.templateKey,
      context.templateVariables,
      `Max retries (${maxAttempts}) exceeded. Last error: ${errorMessage}`,
      attemptCount,
      context
    )
  } else {
    await withProcessingStatusGuard(
      supabase.from('email_queue')
        .update({
          status: 'retrying',
          error_message: errorMessage,
          next_retry_at: nextRetryAt,
          failed_at: now.toISOString(),
          provider: context.provider || null,
          provider_attempts: (serializeAttempts(context.attempts) as unknown as import('@/lib/supabase').Json),
          processing_at: null,
          updated_at: now.toISOString(),
        })
        .eq('id', queueId)
    )
  }
}

/** Puts an address that can never receive email on the suppression list, like a hard bounce. */
async function blockInvalidAddress(
  supabase: ReturnType<typeof createServiceRoleClient>,
  queueId: string,
  toEmail: string
): Promise<void> {
  const { error } = await supabase
    .from('email_suppressions')
    .upsert(
      { email: toEmail.trim().toLowerCase(), reason: 'invalid_address', suppressed_at: new Date().toISOString() },
      // An address already on the list keeps its reason.
      { onConflict: 'email', ignoreDuplicates: true }
    )
  // The next email to it is refused and tried again here, so a failed write is only logged.
  if (error) return log.warn('queue.invalid_address_not_blocked', { queueId, reason: error.message })
  // Shown as a wrong address in the admin panel, not as a failure that a retry could fix.
  await supabase
    .from('email_queue')
    .update({ status: 'suppressed', skipped_reason: 'invalid_address', updated_at: new Date().toISOString() })
    .eq('id', queueId)
}

async function handlePermanentFailure(
  supabase: ReturnType<typeof createServiceRoleClient>,
  queueId: string,
  userId: string,
  templateKey: string,
  templateVariables: Record<string, unknown>,
  failureReason: string,
  attemptCount: number,
  context?: Pick<QueueFailureContext, 'provider' | 'attempts'>
): Promise<void> {
  const now = new Date().toISOString()
  const attempts = serializeAttempts(context?.attempts)

  await withProcessingStatusGuard(
    supabase.from('email_queue')
      .update({
        status: 'dead_letter',
        error_message: failureReason,
        failed_at: now,
        provider: context?.provider || null,
        provider_attempts: (attempts as unknown as import('@/lib/supabase').Json),
        // ADR-005: auth templates drop their variables (and the one-time link in them);
        // every other template keeps them so an admin retry can re-render the email.
        template_variables: (scrubTemplateVariablesForDeadLetter(templateKey, templateVariables) as unknown as import('@/lib/supabase').Json),
        processing_at: null,
        updated_at: now,
      })
      .eq('id', queueId)
  )

  try {
    const { logErrorReport } = await import('@/lib/monitoring/logger')
    await logErrorReport({
      domain: 'queue',
      kind: 'provider_rejected',
      operation: 'queue.dead_letter',
      // Stable: the specific failure text and ids live in subject/details so that a
      // burst of dead letters collapses into one incident with a count.
      summary: 'Queued email exhausted its retries and was dead-lettered',
      subject: { queueId, templateKey, userId },
      provider: context?.provider ? { name: context.provider } : undefined,
      retryability: 'manual_retry',
      nextAction:
        'Inspect the dead letter record, fix the underlying cause, then requeue it from the admin email queue.',
      details: { attemptCount, failureReason, attempts },
    })
  } catch {
    // Non-fatal logging fallback
  }
}
