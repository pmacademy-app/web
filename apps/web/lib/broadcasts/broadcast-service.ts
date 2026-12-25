/**
 * Email Broadcast Service
 *
 * Manages persistent admin email broadcasts. Broadcasts are stored in
 * `email_broadcasts`, their recipient filters are frozen at creation, and
 * the scheduled job queues them in controlled batches using the shared `user-filter-query.ts`
 * layer to guarantee that preview counts match actual send lists.
 */

import { createServiceRoleClient } from '@/lib/supabase'
import { logSystemError } from '@/lib/monitoring/logger'
import { RouteError } from '@/lib/api/with-route'
import { fetchAllRows } from '@/lib/db/pagination'
import { AUTOMATION_METADATA, EmailAutomationsService } from '@/lib/notifications/automations/service'
import { PRIORITY_MATRIX } from '@/lib/notifications/constants'
import { globalFeatureFlagService } from '@/lib/notifications/feature-flags/service'
import { BROADCAST_EMAIL_CATEGORY } from '@/lib/notifications/constants'
import { getBatchUserNotificationPreferences } from '@/lib/notifications/preferences/defaults'
import type { UserNotificationPreferences } from '@/lib/notifications/preferences/types'
import type { Json } from '@/types/database'
import { campaignContent, CAMPAIGN_TEMPLATE, isCancelled, nextInSeries } from './broadcast-state'
import { isRecentEnough, reportTooOldOnce } from './stale-broadcasts'
import { applyUserFilters, chunkIds, countMatchingUsers, sampleMatchingUsers } from './user-filter-query'
import type { AudienceFilters } from './types'
import { appOrigin } from '@/lib/hosts'

/* ─── Types ──────────────────────────────────────────────────────────────── */

export type BroadcastStatus = 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed' | 'failed' | 'cancelled'

export interface BroadcastRecord {
  id: string
  name: string
  description: string | null
  template_key: string
  subject_override: string | null
  batch_size: number
  status: BroadcastStatus
  recipient_filters: AudienceFilters
  scheduled_at: string | null
  started_at: string | null
  completed_at: string | null
  sent_count: number
  failed_count: number
  skipped_count: number
  total_recipients: number | null
  last_batch_index: number
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface CreateBroadcastInput {
  name: string
  description?: string
  template_key: string
  subject_override?: string
  batch_size?: number
  recipient_filters?: AudienceFilters
  created_by?: string
}

export interface UpdateBroadcastInput {
  name?: string
  description?: string
  template_key?: string
  subject_override?: string
  batch_size?: number
  recipient_filters?: AudienceFilters
}

export interface BroadcastListResult {
  broadcasts: BroadcastRecord[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface BatchExecuteResult {
  broadcastId: string
  batchIndex: number
  /** Emails put in the queue by this run. */
  sent: number
  /** People this run could not add because of an error. The next run tries them again. */
  failed: number
  skipped: number
  isComplete: boolean
  totalSent: number
  totalFailed: number
  status: BroadcastStatus
}

/* ─── Service ────────────────────────────────────────────────────────────── */

const PORTFOLIO_ACTIVATION_CAMPAIGN_ID = 'portfolio_activation_sep_2026'

/**
 * CQ-02: true for the portfolio activation campaign, whose dedicated runner is
 * disabled. It reads users without paging, stops at the first 50 auth users,
 * swallows read errors and sends outside the email queue. Sending it through
 * executeBroadcastBatch would instead mail the generic filter audience, so both
 * the cron path and the manual execute path refuse it.
 */
export function isPortfolioActivationBroadcast(b: {
  name?: string | null
  template_key?: string | null
  recipient_filters?: unknown
}): boolean {
  const stored = (b.recipient_filters ?? {}) as Record<string, unknown>
  // Once the admin console has fixed the audience, the chosen filters are one level down.
  const filters = (stored.sourceFilters ?? stored) as Record<string, unknown>
  return (
    b.template_key === 'marketing.portfolio_activation' ||
    b.name === PORTFOLIO_ACTIVATION_CAMPAIGN_ID ||
    b.name === 'Prodily Public Portfolio & First Capstone Campaign' ||
    filters.campaignId === PORTFOLIO_ACTIVATION_CAMPAIGN_ID ||
    filters.target === PORTFOLIO_ACTIVATION_CAMPAIGN_ID
  )
}

/** Thrown by executeBroadcastBatch for a broadcast that must never be sent. */
export class BroadcastRefusedError extends RouteError {
  readonly broadcastId: string

  constructor(broadcastId: string, message: string) {
    super(409, 'CONFLICT', message, { broadcastId })
    this.name = 'BroadcastRefusedError'
    this.broadcastId = broadcastId
  }
}

const PORTFOLIO_ACTIVATION_DISABLED_REASON =
  'runner disabled until it pages reads, pages listUsers past 50, throws on read errors and sends through the queue (CQ-02)'

type Recipient = { id: string; email: string; name: string | null }

const PARALLEL_ENQUEUES = 10
/** People are added to the queue for this long. The route is stopped after 60 seconds. */
const ENQUEUE_BUDGET_MS = 30_000
/** One pass over the queue can take 40 seconds, so it only starts this early in a run. */
const LATEST_FLUSH_START_MS = 12_000

const now = () => new Date().toISOString()

const CHANGED_MEANWHILE = { success: false, error: 'This broadcast was just changed. Refresh and try again.' }

/** What a run reports when it had nothing to do. */
const nothingDone = (broadcast: BroadcastRecord): BatchExecuteResult => ({
  broadcastId: broadcast.id,
  batchIndex: broadcast.last_batch_index,
  sent: 0,
  failed: 0,
  skipped: 0,
  isComplete: broadcast.status === 'completed',
  totalSent: broadcast.sent_count,
  totalFailed: broadcast.failed_count,
  status: broadcast.status,
})

/** The queue drops a template it has no switch for, so a custom one is refused before anyone is added. */
function assertSendableTemplate(broadcast: BroadcastRecord): void {
  if (broadcast.template_key === CAMPAIGN_TEMPLATE && !campaignContent(broadcast.recipient_filters)) {
    throw new BroadcastRefusedError(broadcast.id, `Broadcast ${broadcast.id} was not sent: its text is missing. Nobody was emailed.`)
  }
  if (AUTOMATION_METADATA.some((meta) => meta.key === broadcast.template_key)) return
  throw new BroadcastRefusedError(
    broadcast.id,
    `Broadcast ${broadcast.id} was not sent: this site cannot send the template "${broadcast.template_key}". Nobody was emailed.`
  )
}

/** Why no email of this kind may go out now, or null. Throws when the switches cannot be read. */
async function whyEmailIsOff(templateKey: string): Promise<string | null> {
  if (!(await globalFeatureFlagService.isEnabledAsync('EMAIL_ENABLED'))) return 'email is switched off'
  const { globalPause, automations } = await EmailAutomationsService.readSwitches()
  if (globalPause) return 'all email is paused'
  const isOn = automations.find((automation) => automation.key === templateKey)?.enabled
  return isOn ? null : 'this kind of email is switched off'
}

async function logPaused(broadcast: BroadcastRecord, reason: string): Promise<void> {
  await logSystemError({
    severity: 'warning',
    category: 'cron',
    operation: 'broadcast_paused',
    message: `Broadcast ${broadcast.id} was paused because ${reason}. It will not go out by itself: send it again from the admin console.`,
    details: { broadcastId: broadcast.id },
  })
}

/** True while the scheduled job may work on it. */
const isDue = (broadcast: BroadcastRecord) =>
  ['scheduled', 'sending'].includes(broadcast.status) && Date.parse(broadcast.scheduled_at ?? '') <= Date.now()

/**
 * Moves a broadcast on only while it is still due and nobody else has changed it: a cancel, a
 * step back to draft or a later time is never written over.
 */
async function moveOn(broadcast: BroadcastRecord, values: Record<string, unknown>): Promise<boolean> {
  const { count, error } = await createServiceRoleClient()
    .from('email_broadcasts')
    .update({ ...values, updated_at: now() } as never, { count: 'exact' })
    .eq('id', broadcast.id)
    .eq('last_batch_index', broadcast.last_batch_index)
    .eq('status', broadcast.status)
    .lte('scheduled_at', now())
  if (error) throw new Error(`Failed to update broadcast: ${error.message}`)
  return Boolean(count)
}

type Outcome = 'queued' | 'skipped' | 'not_queued' | 'email_off'

/** Records a person who must not get this email, so no later run picks them again. */
async function recordLeftOut(broadcast: BroadcastRecord, person: Recipient, reason: string): Promise<Outcome> {
  const { error } = await createServiceRoleClient().from('email_queue').insert({
    user_id: person.id,
    to_email: person.email,
    to_name: person.name,
    template_key: broadcast.template_key,
    template_variables: {},
    event_type: 'admin.broadcast',
    priority: PRIORITY_MATRIX.bulk.numericValue,
    status: 'skipped',
    skipped_reason: reason,
    attempt_count: 0,
    max_attempts: PRIORITY_MATRIX.bulk.maxRetries,
    scheduled_at: now(),
    broadcast_id: broadcast.id,
  })
  return !error || error.code === '23505' ? 'skipped' : 'not_queued'
}

async function queueForPerson(
  broadcast: BroadcastRecord,
  person: Recipient,
  preferences: UserNotificationPreferences | undefined
): Promise<Outcome> {
  // The queue checks learning email only. The panel leaves these people out of a first send too.
  if (preferences?.productUpdates.email === false) return recordLeftOut(broadcast, person, 'opted_out')
  const { enqueueNotificationItem } = await import('@/lib/notifications/queue/processor')
  const result = await enqueueNotificationItem({
    userId: person.id,
    toEmail: person.email,
    toName: person.name || undefined,
    channel: 'email',
    templateKey: broadcast.template_key,
    templateVariables: {
      ...(broadcast.template_key === CAMPAIGN_TEMPLATE ? campaignContent(broadcast.recipient_filters) : {}),
      userName: person.name || person.email.split('@')[0] || 'Learner',
      appUrl: appOrigin(),
      ...(broadcast.subject_override ? { subjectOverride: broadcast.subject_override } : {}),
    },
    eventId: `broadcast-${broadcast.id}-${person.id}`,
    eventType: 'admin.broadcast',
    category: BROADCAST_EMAIL_CATEGORY,
    priorityLevel: 'bulk',
    broadcastId: broadcast.id, // stored in email_queue.broadcast_id for deduplication
    preloadedPreferences: preferences,
  })
  if (result.success) return 'queued'
  if (result.refusal === 'paused' || result.refusal === 'switched_off') return 'email_off'
  if (result.refusal === 'duplicate') return 'skipped'
  if (result.refusal === 'suppressed' || result.refusal === 'opted_out') {
    return recordLeftOut(broadcast, person, result.refusal)
  }
  return 'not_queued'
}

/** Adds the next broadcast of a series. Only the run that finished this one calls it, so it happens once. */
async function scheduleNext(broadcast: BroadcastRecord): Promise<void> {
  const next = nextInSeries(broadcast)
  if (!next) return
  const { error } = await createServiceRoleClient().from('email_broadcasts').insert({
    name: broadcast.name,
    description: broadcast.description,
    template_key: broadcast.template_key,
    batch_size: broadcast.batch_size,
    created_by: broadcast.created_by,
    status: 'scheduled',
    scheduled_at: next.scheduled_at,
    recipient_filters: next.recipient_filters as unknown as Json,
  })
  if (!error) return
  await logSystemError({
    severity: 'error',
    category: 'cron',
    operation: 'broadcast_repeat_failed',
    message: `Broadcast ${broadcast.id} was sent, but the next one of its series could not be added: ${error.message}. Schedule it again in the admin console.`,
    details: { broadcastId: broadcast.id },
  })
}

interface BatchTally {
  queued: number
  skipped: number
  notQueued: number
  /** People of this batch nobody has tried yet. */
  remaining: number
  emailOff: boolean
}

/** Queues the given people until everyone is done, time is up, or the broadcast is stopped. */
async function queuePeople(broadcast: BroadcastRecord, userIds: string[], deadline: number): Promise<BatchTally> {
  const supabase = createServiceRoleClient()
  const tally: BatchTally = { queued: 0, skipped: 0, notQueued: 0, remaining: userIds.length, emailOff: false }

  for (const ids of chunkIds(userIds)) {
    if (Date.now() > deadline) return tally
    if ((await BroadcastService.getBroadcast(broadcast.id))?.status !== 'sending') return tally

    const { data, error } = await supabase.from('users').select('id, email, name').in('id', ids)
    if (error) throw new Error(`Recipients could not be read: ${error.message}`)
    const preferences = await getBatchUserNotificationPreferences(supabase, ids, { strict: true })

    for (const group of chunkIds((data ?? []) as Recipient[], PARALLEL_ENQUEUES)) {
      const outcomes = await Promise.all(
        group.map((person) => queueForPerson(broadcast, person, preferences.get(person.id)))
      )
      tally.queued += outcomes.filter((outcome) => outcome === 'queued').length
      tally.skipped += outcomes.filter((outcome) => outcome === 'skipped').length
      tally.notQueued += outcomes.filter((outcome) => outcome === 'not_queued').length
      if (outcomes.includes('email_off')) return { ...tally, emailOff: true }
    }
    // Counts the whole chunk: an account deleted a moment ago has nobody to write to.
    tally.remaining -= ids.length
  }
  return tally
}

/** The totals, counted from the queue itself so a run that was cut off cannot make them wrong. */
async function countQueueRows(broadcastId: string): Promise<{ queued: number; failed: number; skipped: number }> {
  const rows = await fetchAllRows<{ status: string }>((from, to) =>
    createServiceRoleClient()
      .from('email_queue')
      .select('status')
      .eq('broadcast_id', broadcastId)
      .order('id')
      .range(from, to)
  )
  const failed = rows.filter((row) => row.status === 'failed' || row.status === 'dead_letter').length
  const skipped = rows.filter((row) => row.status === 'skipped' || row.status === 'suppressed').length
  return { queued: rows.length - failed - skipped, failed, skipped }
}

/** Marks the waiting emails of a cancelled broadcast so they are never sent. */
async function stopWaitingEmails(broadcastId: string): Promise<void> {
  const { error } = await createServiceRoleClient()
    .from('email_queue')
    .update({ status: 'skipped', skipped_reason: 'broadcast_cancelled', next_retry_at: null, updated_at: now() })
    .eq('broadcast_id', broadcastId)
    .in('status', ['pending', 'retrying'])
  if (error) throw new Error(`Broadcast ${broadcastId} is cancelled, but its waiting emails were not stopped: ${error.message}`)
}

/** A cancel the admin console stored in the filters counts, whatever the status says. */
const toRecord = (row: { status: string; recipient_filters: unknown }): BroadcastRecord =>
  ({ ...row, status: isCancelled(row) ? 'cancelled' : row.status }) as BroadcastRecord

export class BroadcastService {
  /**
   * Returns a paginated list of all broadcasts, newest first.
   */
  static async listBroadcasts(
    page = 1,
    pageSize = 25
  ): Promise<BroadcastListResult> {
    const supabase = createServiceRoleClient()
    const offset = (page - 1) * pageSize
    const { data, count, error } = await supabase
      .from('email_broadcasts')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (error) throw new Error(`Failed to list broadcasts: ${error.message}`)
    const total = count ?? 0
    return {
      broadcasts: (data || []).map(toRecord),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /**
   * Returns a single broadcast record by ID.
   */
  static async getBroadcast(id: string): Promise<BroadcastRecord | null> {
    const supabase = createServiceRoleClient()
    const { data, error } = await supabase
      .from('email_broadcasts')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error(`Failed to get broadcast: ${error.message}`)
    return data && toRecord(data)
  }

  /**
   * Creates a new draft broadcast.
   */
  static async createBroadcast(input: CreateBroadcastInput): Promise<BroadcastRecord | null> {
    const supabase = createServiceRoleClient()
    const { data, error } = await supabase
      .from('email_broadcasts')
      .insert({
        name: input.name.trim(),
        description: input.description?.trim() || null,
        template_key: input.template_key,
        subject_override: input.subject_override?.trim() || null,
        batch_size: input.batch_size ?? 100,
        status: 'draft',
        recipient_filters: (input.recipient_filters ?? {}) as Json,
        created_by: input.created_by || null,
      })
      .select('*')
      .single()
    if (error) throw new Error(`Failed to create broadcast: ${error.message}`)
    return data as unknown as BroadcastRecord
  }

  /**
   * Updates a broadcast. Only allowed when status is 'draft'.
   * Once sending begins, filters are immutable: the admin console keeps its own marks in them.
   */
  static async updateBroadcast(
    id: string,
    input: UpdateBroadcastInput
  ): Promise<{ success: boolean; error?: string }> {
    const supabase = createServiceRoleClient()
    const existing = await this.getBroadcast(id)
    if (!existing) return { success: false, error: 'Broadcast not found.' }
    if (existing.status !== 'draft') {
      return {
        success: false,
        error: `Cannot update broadcast in '${existing.status}' state.`,
      }
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (input.name !== undefined) patch.name = input.name.trim()
    if (input.description !== undefined) patch.description = input.description.trim() || null
    if (input.template_key !== undefined) patch.template_key = input.template_key
    if (input.subject_override !== undefined) patch.subject_override = input.subject_override.trim() || null
    if (input.batch_size !== undefined) patch.batch_size = input.batch_size
    if (input.recipient_filters !== undefined) patch.recipient_filters = input.recipient_filters as unknown as Json

    const { count, error } = await supabase
      .from('email_broadcasts')
      .update(patch as never, { count: 'exact' })
      .eq('id', id)
      .eq('status', existing.status)
    if (error) throw new Error(`Failed to update broadcast: ${error.message}`)
    return count ? { success: true } : CHANGED_MEANWHILE
  }

  /**
   * Deletes a broadcast. Only allowed for drafts.
   */
  static async deleteBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    const supabase = createServiceRoleClient()
    const existing = await this.getBroadcast(id)
    if (!existing) return { success: false, error: 'Broadcast not found.' }
    if (existing.status !== 'draft') {
      return { success: false, error: 'Only draft broadcasts can be deleted.' }
    }
    const { count, error } = await supabase
      .from('email_broadcasts')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('status', existing.status)
    if (error) throw new Error(`Failed to delete broadcast: ${error.message}`)
    return count ? { success: true } : CHANGED_MEANWHILE
  }

  /**
   * Schedules a broadcast for future execution.
   */
  static async scheduleBroadcast(
    id: string,
    scheduledAt: string
  ): Promise<{ success: boolean; error?: string }> {
    const supabase = createServiceRoleClient()
    const existing = await this.getBroadcast(id)
    if (!existing) return { success: false, error: 'Broadcast not found.' }
    if (!['draft', 'scheduled'].includes(existing.status)) {
      return { success: false, error: `Cannot schedule broadcast in '${existing.status}' state.` }
    }
    const { count, error } = await supabase
      .from('email_broadcasts')
      .update(
        { status: 'scheduled', scheduled_at: scheduledAt, updated_at: new Date().toISOString() },
        { count: 'exact' }
      )
      .eq('id', id)
      .eq('status', existing.status)
    if (error) throw new Error(`Failed to schedule broadcast: ${error.message}`)
    return count ? { success: true } : CHANGED_MEANWHILE
  }

  /**
   * Cancels a scheduled, sending, or draft broadcast.
   */
  static async cancelBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    const supabase = createServiceRoleClient()
    const existing = await this.getBroadcast(id)
    if (!existing) return { success: false, error: 'Broadcast not found.' }
    if (['completed', 'failed', 'cancelled'].includes(existing.status)) {
      return { success: false, error: `Cannot cancel broadcast in '${existing.status}' state.` }
    }
    // Any status that is not over yet: a send that starts at this moment is cancelled too.
    const { count, error } = await supabase
      .from('email_broadcasts')
      .update(
        { status: 'cancelled', scheduled_at: null, updated_at: new Date().toISOString() },
        { count: 'exact' }
      )
      .eq('id', id)
      .in('status', ['draft', 'scheduled', 'sending', 'paused'])
    if (error) throw new Error(`Failed to cancel broadcast: ${error.message}`)
    return count ? { success: true } : CHANGED_MEANWHILE
  }

  /**
   * Previews the recipient count for a given filter set.
   * Uses the same filtering logic as broadcast execution.
   */
  static async previewRecipientCount(filters: AudienceFilters): Promise<number> {
    return countMatchingUsers(filters)
  }

  /**
   * Returns a sample of matching users for admin preview.
   */
  static async previewRecipientSample(
    filters: AudienceFilters,
    limit = 50
  ) {
    return sampleMatchingUsers(filters, limit)
  }

  /**
   * Puts the next batch of a broadcast that is due in the email queue. Safe to run again at any
   * point: the database allows one email per person and broadcast.
   *
   * 1. Refuses what cannot be sent, and pauses the broadcast while email is off.
   * 2. Picks the next people who have no row for this broadcast yet. A failed read throws here,
   *    before anything is written, so the next run starts from the same place.
   * 3. Claims the batch with a conditional update, so two runs cannot take the same one.
   * 4. Queues them, and saves progress only while the broadcast is still `sending`.
   */
  static async executeBroadcastBatch(
    broadcastId: string,
    deadline = Date.now() + ENQUEUE_BUDGET_MS
  ): Promise<BatchExecuteResult> {
    const broadcast = await this.getBroadcast(broadcastId)
    if (!broadcast) {
      throw new Error(`Broadcast ${broadcastId} not found`)
    }
    if (isPortfolioActivationBroadcast(broadcast)) {
      throw new BroadcastRefusedError(
        broadcastId,
        `Portfolio activation campaign ${broadcastId} cannot be sent: ${PORTFOLIO_ACTIVATION_DISABLED_REASON}`
      )
    }
    // An admin can change it after the job made its list.
    if (!isDue(broadcast)) return nothingDone(broadcast)
    assertSendableTemplate(broadcast)

    const offReason = await whyEmailIsOff(broadcast.template_key)
    if (offReason) {
      if (await moveOn(broadcast, { status: 'paused' })) await logPaused(broadcast, offReason)
      return nothingDone({ ...broadcast, status: 'paused' })
    }

    const { userIds, total } = await applyUserFilters(
      { ...broadcast.recipient_filters, excludeBroadcastId: broadcastId },
      { page: 1, pageSize: broadcast.batch_size }
    )
    const alreadyHandled = broadcast.sent_count + broadcast.failed_count + broadcast.skipped_count
    const claimed: BroadcastRecord = {
      ...broadcast,
      status: 'sending',
      last_batch_index: broadcast.last_batch_index + 1,
    }
    const isClaimed = await moveOn(broadcast, {
      status: claimed.status,
      last_batch_index: claimed.last_batch_index,
      started_at: broadcast.started_at ?? now(),
      total_recipients: broadcast.total_recipients ?? alreadyHandled + total,
    })
    // Another run took this batch, or an admin changed or cancelled the broadcast.
    if (!isClaimed) return nothingDone((await this.getBroadcast(broadcastId)) ?? broadcast)

    const tally = await queuePeople(claimed, userIds, deadline)
    const isDone = total <= userIds.length && tally.remaining === 0 && tally.notQueued === 0 && !tally.emailOff
    const totals = await countQueueRows(broadcastId)
    let status: BroadcastStatus = tally.emailOff ? 'paused' : isDone ? 'completed' : 'sending'

    const isSaved = await moveOn(claimed, {
      status,
      sent_count: totals.queued,
      failed_count: totals.failed,
      skipped_count: totals.skipped,
      completed_at: isDone ? now() : null,
    })
    if (!isSaved) {
      status = (await this.getBroadcast(broadcastId))?.status ?? 'cancelled'
      if (status === 'cancelled') await stopWaitingEmails(broadcastId)
    } else if (isDone) {
      await scheduleNext(broadcast)
    } else if (tally.emailOff) {
      await logPaused(broadcast, 'email was paused or switched off while it was being sent')
    }

    return {
      broadcastId,
      batchIndex: claimed.last_batch_index,
      sent: tally.queued,
      failed: tally.notQueued,
      skipped: tally.skipped,
      isComplete: status === 'completed',
      totalSent: totals.queued,
      totalFailed: totals.failed,
      status,
    }
  }

  /**
   * Sends the broadcasts that are due and continues the ones that were started, as long as they
   * are less than 48 hours old. Older ones are left exactly as they are and reported once.
   * Called by the cron endpoint.
   */
  static async processScheduledBroadcasts(): Promise<{ processed: number; errors: number }> {
    const startedAt = Date.now()
    let processed = 0
    let errors = 0
    let hasNewEmails = false

    let due: DueBroadcast[]
    try {
      due = await loadDueBroadcasts()
    } catch (err) {
      await logRunFailed('The scheduled broadcasts could not be read', err)
      return { processed, errors: 1 }
    }

    for (const b of due) {
      if (Date.now() > startedAt + ENQUEUE_BUDGET_MS) break
      // One broadcast that fails must not stop the others.
      try {
        if (isPortfolioActivationBroadcast(b)) {
          // CQ-02: mark the row failed so the cron stops picking it up.
          const markError = await markFailed(b.id)
          void logSystemError({
            severity: 'warning',
            category: 'cron',
            operation: 'broadcast_portfolio_activation_disabled',
            message:
              `Portfolio activation campaign ${b.id} skipped: ${PORTFOLIO_ACTIVATION_DISABLED_REASON}` +
              (markError ? `; marking it failed also failed: ${markError}` : ''),
          })
          continue
        }
        const result = await this.executeBroadcastBatch(b.id, startedAt + ENQUEUE_BUDGET_MS)
        processed++
        if (result.sent > 0) hasNewEmails = true
        if (result.failed > 0) {
          await logRunFailed(`${result.failed} people could not be added to broadcast ${b.id}`)
        }
      } catch (err) {
        errors++
        if (err instanceof BroadcastRefusedError) {
          const markError = await markFailed(b.id)
          await logSystemError({
            severity: 'warning',
            category: 'cron',
            operation: 'broadcast_refused',
            message: err.message + (markError ? ` It could not be marked failed: ${markError}` : ''),
            details: { broadcastId: b.id },
          })
        } else {
          // Left as it is: a database that was down for a minute must not end a broadcast. The
          // next run tries again, until the broadcast is 48 hours old.
          await logRunFailed(`Broadcast ${b.id} stopped before it was finished`, err)
        }
      }
    }

    if (hasNewEmails && Date.now() - startedAt < LATEST_FLUSH_START_MS) {
      // Best effort: the queue has its own job, which sends whatever is still waiting. One
      // batch only, because the pace of broadcast emails is set per batch (email-lanes.ts).
      try {
        const { processEmailQueue } = await import('@/lib/notifications/queue/processor')
        await processEmailQueue()
      } catch (err) {
        console.warn('[BroadcastService] processEmailQueue error (non-fatal):', err)
      }
    }
    return { processed, errors }
  }
}

type DueBroadcast = {
  id: string
  name: string | null
  template_key: string | null
  recipient_filters: unknown
  scheduled_at: string | null
  started_at: string | null
}

const DUE_COLUMNS = 'id, name, template_key, recipient_filters, scheduled_at, started_at'

/**
 * What is due now or half finished, without the ones that are too old. A row in 'sending' without
 * a scheduled time was started by hand in the console and is finished there.
 */
async function loadDueBroadcasts(): Promise<DueBroadcast[]> {
  const load = async (status: BroadcastStatus) => {
    const { data, error } = await createServiceRoleClient()
      .from('email_broadcasts')
      .select(DUE_COLUMNS)
      .eq('status', status)
      .lte('scheduled_at', now())
    if (error) throw new Error(error.message)
    return (data ?? []).filter((row) => !isCancelled({ ...row, status }))
  }
  const scheduled = await load('scheduled')
  // A broadcast larger than one batch is left in 'sending' after its first batch.
  const started = await load('sending')

  const due = new Map<string, DueBroadcast>()
  const tooOld: string[] = []
  for (const row of scheduled) {
    if (isRecentEnough(row.scheduled_at)) due.set(row.id, row)
    else tooOld.push(row.id)
  }
  for (const row of started) {
    if (due.has(row.id)) continue
    if (isRecentEnough(row.started_at)) due.set(row.id, row)
    else tooOld.push(row.id)
  }
  await reportTooOldOnce('email', tooOld)
  return [...due.values()]
}

/** Returns the error message, if any. One that was cancelled or moved back to draft stays so. */
async function markFailed(id: string): Promise<string | null> {
  const { error } = await createServiceRoleClient()
    .from('email_broadcasts')
    .update({ status: 'failed', updated_at: now() })
    .eq('id', id)
    .in('status', ['scheduled', 'sending'])
  return error?.message ?? null
}

async function logRunFailed(what: string, err?: unknown): Promise<void> {
  const cause = err === undefined ? '' : `: ${err instanceof Error ? err.message : String(err)}`
  await logSystemError({
    severity: 'error',
    category: 'cron',
    operation: 'broadcast_run_failed',
    message: `${what}${cause}. The next run tries again.`,
    error: err,
  })
}
