/**
 * In-App Notification Manager Service
 *
 * Manages admin-initiated in-app notification campaigns and broadcasts.
 * Integrates with the unified server-side user filtering engine (`user-filter-query.ts`)
 * for targeting, recipient preview, and execution, and persists learner rows in `in_app_notifications`.
 */

import { createServiceRoleClient } from '@/lib/supabase'
import { fetchAllRows } from '@/lib/db/pagination'
import { buildIlikeOrFilter } from '@/lib/db/search-filter'
import { logSystemError } from '@/lib/monitoring/logger'
import { globalFeatureFlagService } from '@/lib/notifications/feature-flags/service'
import { createInAppNotification } from '@/lib/notifications/in-app/service'
import { getBatchUserNotificationPreferences } from '@/lib/notifications/preferences/defaults'
import type { UserNotificationPreferences } from '@/lib/notifications/preferences/types'
import { isRecentEnough, reportTooOldOnce } from './stale-broadcasts'
import { chunkIds, queryUserIds } from './user-filter-query'
import type { AudienceFilters } from './types'
import type { NotificationPriorityLevel } from '@/lib/notifications/types'

/* ─── Types ──────────────────────────────────────────────────────────────── */

export type InAppBroadcastStatus =
  | 'draft'
  | 'scheduled'
  | 'sending'
  | 'completed'
  | 'paused'
  | 'cancelled'
  | 'failed'

export type InAppAudienceType = 'all' | 'individual' | 'cohort' | 'filtered'
export type InAppPriorityLevel = 'low' | 'medium' | 'high' | 'urgent'
export type InAppCategory =
  | 'announcement'
  | 'learning'
  | 'achievements'
  | 'product_updates'
  | 'security'
  | 'marketing'

export interface InAppBroadcastItem {
  id: string
  title: string
  body: string
  category: string
  priority: InAppPriorityLevel
  priorityNumber: number
  actionUrl: string | null
  audience: InAppAudienceType
  targetUserId: string | null
  targetCohortId: string | null
  recipientFilters: AudienceFilters
  status: InAppBroadcastStatus
  scheduledAt: string | null
  sentAt: string | null
  expiresAt: string | null
  totalTargeted: number
  totalDelivered: number
  totalRead: number
  readRate: number
  createdBy: string | null
  idempotencyKey: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateInAppBroadcastInput {
  title: string
  body: string
  category?: InAppCategory | string
  priority?: InAppPriorityLevel
  actionUrl?: string | null
  audience?: InAppAudienceType
  targetUserId?: string | null
  targetCohortId?: string | null
  recipientFilters?: AudienceFilters
  scheduledAt?: string | null
  expiresAt?: string | null
  status?: InAppBroadcastStatus
  createdBy?: string | null
  idempotencyKey?: string | null
}

export interface UpdateInAppBroadcastInput {
  title?: string
  body?: string
  category?: InAppCategory | string
  priority?: InAppPriorityLevel
  actionUrl?: string | null
  audience?: InAppAudienceType
  targetUserId?: string | null
  targetCohortId?: string | null
  recipientFilters?: AudienceFilters
  scheduledAt?: string | null
  expiresAt?: string | null
}

export interface InAppBroadcastListResult {
  broadcasts: InAppBroadcastItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  metrics: {
    totalCreated: number
    totalDelivered: number
    totalRead: number
    averageReadRate: number
    scheduledCount: number
    draftCount: number
  }
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

export function mapPriorityLevelToNumber(level: InAppPriorityLevel): number {
  switch (level) {
    case 'urgent':
      return 1
    case 'high':
      return 2
    case 'medium':
      return 5
    case 'low':
      return 8
    default:
      return 5
  }
}

export function mapNumberToPriorityLevel(num: number): InAppPriorityLevel {
  if (num <= 1) return 'urgent'
  if (num <= 2) return 'high'
  if (num <= 5) return 'medium'
  return 'low'
}

function mapPriorityToMatrixKey(level: InAppPriorityLevel): NotificationPriorityLevel {
  switch (level) {
    case 'urgent':
      return 'critical'
    case 'high':
      return 'high'
    case 'medium':
      return 'medium'
    case 'low':
      return 'low'
    default:
      return 'medium'
  }
}

function mapRowToItem(r: Record<string, unknown>): InAppBroadcastItem {
  const priorityNum = Number(r.priority) || 5
  const delivered = Number(r.total_delivered) || 0
  const read = Number(r.total_read) || 0
  const rate = delivered > 0 ? Math.round((read / delivered) * 100) : 0

  return {
    id: String(r.id),
    title: String(r.title || ''),
    body: String(r.body || ''),
    category: String(r.category || 'announcement'),
    priority: mapNumberToPriorityLevel(priorityNum),
    priorityNumber: priorityNum,
    actionUrl: r.action_url ? String(r.action_url) : null,
    audience: (r.audience as InAppAudienceType) || 'all',
    targetUserId: r.target_user_id ? String(r.target_user_id) : null,
    targetCohortId: r.target_cohort_id ? String(r.target_cohort_id) : null,
    recipientFilters: (r.recipient_filters as AudienceFilters) || {},
    status: (r.status as InAppBroadcastStatus) || 'draft',
    scheduledAt: r.scheduled_at ? String(r.scheduled_at) : null,
    sentAt: r.sent_at ? String(r.sent_at) : null,
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    totalTargeted: Number(r.total_targeted) || 0,
    totalDelivered: delivered,
    totalRead: read,
    readRate: rate,
    createdBy: r.created_by ? String(r.created_by) : null,
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  }
}

/** The job may run for 60 seconds, next to the email broadcasts. */
const RUN_BUDGET_MS = 40_000
const PER_RUN = 10
const PARALLEL_WRITES = 10
/** How many people are written to between two looks at whether an admin cancelled. */
const CHECK_EVERY = 50

const CHANGED_MEANWHILE = { success: false, error: 'This notification was just changed. Refresh and try again.' }

/** The start of the key each learner's copy is stored under. */
const inboxKey = (broadcastId: string, userId = '') => `inapp-${broadcastId}-${userId}`

const messageOf = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback)

/** Null only when it does not exist. Throws when it cannot be read. */
async function loadBroadcast(id: string): Promise<InAppBroadcastItem | null> {
  const { data, error } = await createServiceRoleClient().from('in_app_broadcasts').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(`The notification could not be read: ${error.message}`)
  return data && mapRowToItem(data as unknown as Record<string, unknown>)
}

/** Changes a broadcast only while it has one of these statuses. False when it did not. */
async function updateWhile(
  id: string,
  statuses: readonly InAppBroadcastStatus[],
  patch: Record<string, unknown>,
  { onlyIfDue = false } = {}
): Promise<boolean> {
  const now = new Date().toISOString()
  const update = createServiceRoleClient()
    .from('in_app_broadcasts')
    .update({ ...patch, updated_at: now } as never, { count: 'exact' })
    .eq('id', id)
    .in('status', [...statuses])
  const { count, error } = await (onlyIfDue ? update.lte('scheduled_at', now) : update)
  if (error) throw new Error(`The notification could not be saved: ${error.message}`)
  return Boolean(count)
}

async function loadPeopleWithCopy(broadcastId: string): Promise<Set<string>> {
  const rows = await fetchAllRows<{ user_id: string }>((from, to) =>
    createServiceRoleClient()
      .from('in_app_notifications')
      .select('user_id')
      .like('idempotency_key', `${inboxKey(broadcastId)}%`)
      .order('id')
      .range(from, to)
  )
  return new Set(rows.map((row) => row.user_id))
}

interface RunTally {
  delivered: number
  skipped: number
  failed: number
  remaining: number
}

async function writeForPerson(
  broadcast: InAppBroadcastItem,
  userId: string,
  preferences: UserNotificationPreferences | undefined
): Promise<'delivered' | 'skipped' | 'failed'> {
  const result = await createInAppNotification({
    userId,
    idempotencyKey: inboxKey(broadcast.id, userId),
    category: broadcast.category,
    title: broadcast.title,
    body: broadcast.body,
    actionUrl: broadcast.actionUrl || undefined,
    priority: mapPriorityToMatrixKey(broadcast.priority),
    preloadedPreferences: preferences,
  })
  if (result.success) return 'delivered'
  return result.reason?.startsWith('user_disabled_') ? 'skipped' : 'failed'
}

/** Writes for the given people until everyone is done, time is up, or the broadcast is cancelled. */
async function writeAudience(broadcast: InAppBroadcastItem, userIds: string[], deadline: number): Promise<RunTally> {
  const tally: RunTally = { delivered: 0, skipped: 0, failed: 0, remaining: userIds.length }
  for (const ids of chunkIds(userIds, CHECK_EVERY)) {
    if (Date.now() > deadline || (await loadBroadcast(broadcast.id))?.status !== 'sending') return tally
    const preferences = await getBatchUserNotificationPreferences(createServiceRoleClient(), ids, { strict: true })
    for (const group of chunkIds(ids, PARALLEL_WRITES)) {
      const outcomes = await Promise.all(group.map((id) => writeForPerson(broadcast, id, preferences.get(id))))
      for (const outcome of outcomes) tally[outcome] += 1
      tally.remaining -= group.length
    }
  }
  return tally
}

type DueInAppBroadcast = { id: string; title: string; scheduled_at: string | null }

/**
 * What is due or half sent, oldest first, without the ones that are too old. A row in 'sending'
 * without a scheduled time was started by hand in the console and is finished there.
 */
async function loadDueBroadcasts(): Promise<DueInAppBroadcast[]> {
  const { data, error } = await createServiceRoleClient()
    .from('in_app_broadcasts')
    .select('id, title, scheduled_at')
    .in('status', ['scheduled', 'sending'])
    .lte('scheduled_at', new Date().toISOString())
    .order('scheduled_at', { ascending: true })
    .order('id')
  if (error) throw new Error(error.message)
  const rows = data ?? []
  await reportTooOldOnce(
    'in_app',
    rows.filter((row) => !isRecentEnough(row.scheduled_at)).map((row) => row.id)
  )
  return rows.filter((row) => isRecentEnough(row.scheduled_at)).slice(0, PER_RUN)
}

/* ─── Service ────────────────────────────────────────────────────────────── */

export class InAppManagerService {
  /**
   * Returns a paginated list of all in-app notifications/broadcasts with metrics.
   */
  static async listBroadcasts(
    page = 1,
    pageSize = 25,
    status?: string,
    search?: string
  ): Promise<InAppBroadcastListResult> {
    const supabase = createServiceRoleClient()
    const offset = (page - 1) * pageSize

    try {
      let q = supabase
        .from('in_app_broadcasts')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })

      if (status && status !== 'all') {
        q = q.eq('status', status)
      }

      if (search && search.trim()) {
        q = q.or(buildIlikeOrFilter(['title', 'body'], search))
      }

      const { data, count, error } = await q.range(offset, offset + pageSize - 1)
      if (error) throw error

      const total = count ?? 0
      const items = (data || []).map((r) => mapRowToItem(r as unknown as Record<string, unknown>))

      // Recalculate read counts dynamically for completed broadcasts
      for (const item of items) {
        if (item.status === 'completed' && item.totalDelivered > 0) {
          try {
            const { count: readCount } = await supabase
              .from('in_app_notifications')
              .select('id', { count: 'exact', head: true })
              .like('idempotency_key', `inapp-${item.id}-%`)
              .eq('is_read', true)

            if (typeof readCount === 'number' && readCount !== item.totalRead) {
              item.totalRead = readCount
              item.readRate = item.totalDelivered > 0 ? Math.round((readCount / item.totalDelivered) * 100) : 0
              const { error: storeError } = await supabase
                .from('in_app_broadcasts')
                .update({ total_read: readCount })
                .eq('id', item.id)
              if (storeError) {
                console.warn('[InAppManagerService.listBroadcasts] Read count not stored:', storeError.message)
              }
            }
          } catch {
            // Keep existing totalRead
          }
        }
      }

      const metrics = await this.getSummaryMetrics()

      return {
        broadcasts: items,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        metrics,
      }
    } catch (err) {
      console.error('[InAppManagerService.listBroadcasts] Error:', err)
      return {
        broadcasts: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
        metrics: {
          totalCreated: 0,
          totalDelivered: 0,
          totalRead: 0,
          averageReadRate: 0,
          scheduledCount: 0,
          draftCount: 0,
        },
      }
    }
  }

  /**
   * Computes aggregated summary KPIs across all in-app broadcasts.
   */
  static async getSummaryMetrics(): Promise<{
    totalCreated: number
    totalDelivered: number
    totalRead: number
    averageReadRate: number
    scheduledCount: number
    draftCount: number
  }> {
    const supabase = createServiceRoleClient()
    try {
      const { data, error } = await supabase
        .from('in_app_broadcasts')
        .select('status, total_delivered, total_read')

      if (error || !data) {
        return {
          totalCreated: 0,
          totalDelivered: 0,
          totalRead: 0,
          averageReadRate: 0,
          scheduledCount: 0,
          draftCount: 0,
        }
      }

      let totalDelivered = 0
      let totalRead = 0
      let scheduledCount = 0
      let draftCount = 0

      for (const row of data) {
        if (row.status === 'scheduled') scheduledCount++
        if (row.status === 'draft') draftCount++
        totalDelivered += Number(row.total_delivered) || 0
        totalRead += Number(row.total_read) || 0
      }

      const averageReadRate =
        totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0

      return {
        totalCreated: data.length,
        totalDelivered,
        totalRead,
        averageReadRate,
        scheduledCount,
        draftCount,
      }
    } catch {
      return {
        totalCreated: 0,
        totalDelivered: 0,
        totalRead: 0,
        averageReadRate: 0,
        scheduledCount: 0,
        draftCount: 0,
      }
    }
  }

  /**
   * Fetches a single in-app broadcast by ID.
   */
  static async getBroadcast(id: string): Promise<InAppBroadcastItem | null> {
    const supabase = createServiceRoleClient()
    try {
      const { data, error } = await supabase
        .from('in_app_broadcasts')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (error || !data) return null
      return mapRowToItem(data as unknown as Record<string, unknown>)
    } catch {
      return null
    }
  }

  /**
   * Creates a new in-app notification campaign (Draft, Scheduled, or Immediate).
   */
  static async createBroadcast(input: CreateInAppBroadcastInput): Promise<InAppBroadcastItem> {
    const supabase = createServiceRoleClient()
    const priority = input.priority || 'medium'
    const priorityNum = mapPriorityLevelToNumber(priority)
    const idempotencyKey =
      input.idempotencyKey || `inapp-bcast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    const isImmediate = input.status === 'sending' || input.status === 'completed'
    const initialStatus: InAppBroadcastStatus = input.scheduledAt
      ? 'scheduled'
      : isImmediate
      ? 'draft'
      : (input.status || 'draft')

    const payload = {
      title: input.title.trim(),
      body: input.body.trim(),
      category: input.category || 'announcement',
      priority: priorityNum,
      action_url: input.actionUrl?.trim() || null,
      audience: input.audience || 'all',
      target_user_id: input.audience === 'individual' ? input.targetUserId || null : null,
      target_cohort_id: input.audience === 'cohort' ? input.targetCohortId || null : null,
      recipient_filters: input.recipientFilters || {},
      status: initialStatus,
      scheduled_at: input.scheduledAt || null,
      expires_at: input.expiresAt || null,
      total_targeted: 0,
      total_delivered: 0,
      total_read: 0,
      created_by: input.createdBy || null,
      idempotency_key: idempotencyKey,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('in_app_broadcasts')
      .insert(payload as never)
      .select()
      .single()

    if (error || !data) {
      throw new Error(error?.message || 'Failed to create in-app broadcast')
    }

    const item = mapRowToItem(data as unknown as Record<string, unknown>)

    // If status is immediate execution requested, trigger dispatch right away
    if (isImmediate) {
      const execRes = await this.executeBroadcast(item.id)
      if (!execRes.success && execRes.error) {
        console.error('[InAppManagerService.createBroadcast] Execution failed:', execRes.error)
      }
      const updated = await this.getBroadcast(item.id)
      return updated || item
    }

    return item
  }

  /**
   * Updates an existing in-app notification (Draft, Scheduled, Paused, or Delivered/Completed).
   * When modifying a delivered broadcast, changes to title/body/category/actionUrl/priority
   * are synchronized to all matching rows in learner inboxes.
   */
  static async updateBroadcast(
    id: string,
    input: UpdateInAppBroadcastInput
  ): Promise<InAppBroadcastItem> {
    const supabase = createServiceRoleClient()
    const existing = await this.getBroadcast(id)
    if (!existing) throw new Error('In-app broadcast not found.')

    if (existing.status === 'cancelled') {
      throw new Error(`Cannot modify cancelled broadcast.`)
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (input.title !== undefined) updatePayload.title = input.title.trim()
    if (input.body !== undefined) updatePayload.body = input.body.trim()
    if (input.category !== undefined) updatePayload.category = input.category
    if (input.priority !== undefined) {
      updatePayload.priority = mapPriorityLevelToNumber(input.priority)
    }
    if (input.actionUrl !== undefined) updatePayload.action_url = input.actionUrl?.trim() || null
    if (input.audience !== undefined && ['draft', 'scheduled'].includes(existing.status)) {
      updatePayload.audience = input.audience
    }
    if (input.targetUserId !== undefined && ['draft', 'scheduled'].includes(existing.status)) {
      updatePayload.target_user_id = input.targetUserId
    }
    if (input.targetCohortId !== undefined && ['draft', 'scheduled'].includes(existing.status)) {
      updatePayload.target_cohort_id = input.targetCohortId
    }
    if (input.recipientFilters !== undefined && ['draft', 'scheduled'].includes(existing.status)) {
      updatePayload.recipient_filters = input.recipientFilters
    }
    if (input.scheduledAt !== undefined) {
      updatePayload.scheduled_at = input.scheduledAt
      if (input.scheduledAt && existing.status === 'draft') {
        updatePayload.status = 'scheduled'
      }
    }
    if (input.expiresAt !== undefined) updatePayload.expires_at = input.expiresAt

    const { data, error } = await supabase
      .from('in_app_broadcasts')
      .update(updatePayload as never)
      .eq('id', id)
      .eq('status', existing.status)
      .select()
      .single()

    if (error || !data) {
      throw new Error(error?.message || 'Failed to update in-app broadcast')
    }

    // If the notification was already delivered, synchronize changes to learner inboxes
    if (existing.totalDelivered > 0) {
      const notifPatch: Record<string, unknown> = {}
      if (input.title !== undefined) notifPatch.title = input.title.trim()
      if (input.body !== undefined) notifPatch.body = input.body.trim()
      if (input.category !== undefined) notifPatch.category = input.category
      if (input.actionUrl !== undefined) notifPatch.action_url = input.actionUrl?.trim() || null
      if (input.priority !== undefined) {
        notifPatch.priority = mapPriorityLevelToNumber(input.priority)
      }

      if (Object.keys(notifPatch).length > 0) {
        await supabase
          .from('in_app_notifications')
          .update(notifPatch as never)
          .like('idempotency_key', `inapp-${id}-%`)
      }
    }

    return mapRowToItem(data as unknown as Record<string, unknown>)
  }

  /**
   * Deletes a draft, cancelled, or failed in-app broadcast.
   */
  static async deleteBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    const supabase = createServiceRoleClient()
    try {
      const existing = await this.getBroadcast(id)
      if (!existing) return { success: false, error: 'Broadcast not found.' }
      if (!['draft', 'cancelled', 'failed'].includes(existing.status)) {
        return { success: false, error: 'Only draft, cancelled, or failed broadcasts can be deleted.' }
      }

      const { count, error } = await supabase
        .from('in_app_broadcasts')
        .delete({ count: 'exact' })
        .eq('id', id)
        .eq('status', existing.status)
      if (error) throw error
      return count ? { success: true } : CHANGED_MEANWHILE
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delete failed' }
    }
  }

  /**
   * Schedules an in-app notification for future dispatch.
   */
  static async scheduleBroadcast(
    id: string,
    scheduledAt: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getBroadcast(id)
      if (!existing) return { success: false, error: 'Broadcast not found.' }
      if (!['draft', 'scheduled'].includes(existing.status)) {
        return { success: false, error: `Cannot schedule broadcast in '${existing.status}' status.` }
      }

      const isSaved = await updateWhile(id, ['draft', 'scheduled'], { status: 'scheduled', scheduled_at: scheduledAt })
      return isSaved ? { success: true } : CHANGED_MEANWHILE
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Schedule failed' }
    }
  }

  /**
   * Cancels a scheduled, paused, or sending/failed in-app notification.
   */
  static async cancelBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getBroadcast(id)
      if (!existing) return { success: false, error: 'Broadcast not found.' }
      if (!['scheduled', 'draft', 'paused', 'sending', 'failed'].includes(existing.status)) {
        return { success: false, error: `Cannot cancel broadcast in '${existing.status}' status.` }
      }

      const isSaved = await updateWhile(id, ['scheduled', 'draft', 'paused', 'sending', 'failed'], {
        status: 'cancelled',
        scheduled_at: null,
      })
      return isSaved ? { success: true } : CHANGED_MEANWHILE
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Cancellation failed' }
    }
  }

  /**
   * Pauses a scheduled in-app notification.
   */
  static async pauseBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getBroadcast(id)
      if (!existing) return { success: false, error: 'Broadcast not found.' }
      if (existing.status !== 'scheduled') {
        return { success: false, error: 'Only scheduled broadcasts can be paused.' }
      }

      const isSaved = await updateWhile(id, ['scheduled'], { status: 'paused' })
      return isSaved ? { success: true } : CHANGED_MEANWHILE
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Pause failed' }
    }
  }

  /**
   * Resumes a paused in-app notification back to scheduled state.
   */
  static async resumeBroadcast(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getBroadcast(id)
      if (!existing) return { success: false, error: 'Broadcast not found.' }
      if (existing.status !== 'paused') {
        return { success: false, error: 'Only paused broadcasts can be resumed.' }
      }

      const isSaved = await updateWhile(id, ['paused'], { status: 'scheduled' })
      return isSaved ? { success: true } : CHANGED_MEANWHILE
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resume failed' }
    }
  }

  /**
   * Resolves target recipient user IDs for an in-app broadcast based on audience selection.
   */
  static async resolveRecipients(broadcast: InAppBroadcastItem): Promise<string[]> {
    if (broadcast.audience === 'individual') {
      return broadcast.targetUserId ? [broadcast.targetUserId] : []
    }

    if (broadcast.audience === 'cohort') {
      const cohortId = broadcast.targetCohortId
      if (!cohortId) return []
      const members = await fetchAllRows<{ user_id: string }>((from, to) =>
        createServiceRoleClient()
          .from('cohort_members')
          .select('user_id')
          .eq('cohort_id', cohortId)
          .order('user_id')
          .range(from, to)
      )
      return members.map((member) => member.user_id)
    }

    if (broadcast.audience === 'filtered') {
      const { userIds } = await queryUserIds(broadcast.recipientFilters || {})
      return userIds
    }

    // Default 'all': query all active users using empty filter definition
    const { userIds } = await queryUserIds({})
    return userIds
  }

  /**
   * Writes an in-app broadcast to everyone it is for. Safe to run again: people who have a copy
   * are left alone. When time runs out or some writes fail it stays 'sending', and the scheduled
   * job continues it. Every status change holds only while nobody else changed it, so a cancel
   * is never written over.
   *
   * The scheduled job passes `onlyIfDue`: it made its list earlier, and an admin may have moved
   * the broadcast back to draft or to a later time since. `isTakenBack` tells it that one did.
   */
  static async executeBroadcast(
    id: string,
    { deadline = Date.now() + RUN_BUDGET_MS, onlyIfDue = false } = {}
  ): Promise<{ success: boolean; targeted: number; delivered: number; error?: string; isTakenBack?: boolean }> {
    try {
      const broadcast = await loadBroadcast(id)
      if (!broadcast) return { success: false, targeted: 0, delivered: 0, error: 'Broadcast not found.' }

      const refuse = (error: string) => ({
        success: false,
        targeted: broadcast.totalTargeted,
        delivered: broadcast.totalDelivered,
        error,
      })
      const takenBack = () => ({ ...refuse(CHANGED_MEANWHILE.error), isTakenBack: true })
      const isDue =
        ['scheduled', 'sending'].includes(broadcast.status) && Date.parse(broadcast.scheduledAt ?? '') <= Date.now()
      if (onlyIfDue && !isDue) return takenBack()
      if (broadcast.status === 'completed') return refuse('Broadcast is already completed.')
      if (broadcast.status === 'cancelled') return refuse('Cannot execute cancelled broadcast.')
      if (broadcast.status === 'paused') return refuse('Cannot execute paused broadcast.')

      if (!(await globalFeatureFlagService.isEnabledAsync('IN_APP_NOTIFICATIONS_ENABLED'))) {
        // Paused, so that switching them on again later does not send this by itself.
        const isPaused = await updateWhile(id, [broadcast.status], { status: 'paused' }, { onlyIfDue })
        if (!isPaused) return takenBack()
        return refuse('In-app notifications are switched off, so this one was paused.')
      }

      // Before the claim: when the audience cannot be read, the broadcast is left as it was.
      const recipientIds = await this.resolveRecipients(broadcast)
      const targeted = recipientIds.length

      const claim = { status: 'sending', total_targeted: targeted }
      if (!(await updateWhile(id, [broadcast.status], claim, { onlyIfDue }))) return takenBack()

      const alreadyDelivered = await loadPeopleWithCopy(id)
      const tally = await writeAudience(
        broadcast,
        recipientIds.filter((userId) => !alreadyDelivered.has(userId)),
        deadline
      )
      const delivered = alreadyDelivered.size + tally.delivered

      const isDone = tally.failed === 0 && tally.remaining === 0
      const isSaved = await updateWhile(id, ['sending'], {
        ...(isDone ? { status: 'completed', sent_at: new Date().toISOString() } : {}),
        total_delivered: delivered,
      })
      if (!isSaved) await updateWhile(id, ['cancelled'], { total_delivered: delivered })

      if (tally.failed > 0) {
        return { success: false, targeted, delivered, error: `${tally.failed} people could not be reached yet.` }
      }
      return { success: true, targeted, delivered }
    } catch (err) {
      console.error('[InAppManagerService.executeBroadcast] Execution error:', err)
      return { success: false, targeted: 0, delivered: 0, error: messageOf(err, 'Execution failed') }
    }
  }

  /**
   * Cron processor for in-app broadcasts that are due, and for the ones an earlier run did not
   * finish. Leaves anything more than 48 hours old alone.
   */
  static async processScheduledInAppBroadcasts(): Promise<{ processed: number; errors: string[] }> {
    const deadline = Date.now() + RUN_BUDGET_MS
    const errors: string[] = []
    let processed = 0

    try {
      for (const row of await loadDueBroadcasts()) {
        if (Date.now() > deadline) break
        const result = await this.executeBroadcast(row.id, { deadline, onlyIfDue: true })
        if (result.success) processed++
        else if (!result.isTakenBack) errors.push(`[${row.title}] ${result.error}`)
      }
    } catch (err) {
      errors.push(messageOf(err, 'Cron query error'))
    }

    if (errors.length > 0) {
      await logSystemError({
        severity: 'warning',
        category: 'cron',
        operation: 'in_app_broadcast_run_failed',
        message: 'Scheduled in-app notifications were not all sent. The next run continues them.',
        details: { errors: errors.slice(0, 20) },
      })
    }
    return { processed, errors }
  }
}
