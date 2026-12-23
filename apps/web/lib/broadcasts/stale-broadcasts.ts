/**
 * How old a scheduled or unfinished broadcast may be before the scheduled job leaves it alone.
 *
 * The job runs every few minutes and writes to learners by itself. A broadcast that was due long
 * ago (the job was down, a run crashed, the row was forgotten) must not go out because the job
 * works again: an admin decides that in the console.
 */
import { logSystemError } from '@/lib/monitoring/logger'
import { createServiceRoleClient } from '@/lib/supabase'
import { chunkIds } from './user-filter-query'

export const STALE_AFTER_MS = 48 * 60 * 60 * 1000

/** False without a date: with no way to tell how old it is, it counts as too old. */
export function isRecentEnough(when: string | null | undefined): boolean {
  const time = Date.parse(when ?? '')
  return Number.isFinite(time) && Date.now() - time <= STALE_AFTER_MS
}

/** The logger keeps at most 50 items of a list, and the ids are how the next run knows. */
const IDS_PER_INCIDENT = 50

/**
 * Logs one incident for the broadcasts that were left alone, and never again for the same ones:
 * the ids already reported are read back from the earlier incidents.
 */
export async function reportTooOldOnce(kind: 'email' | 'in_app', ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const operation = `${kind}_broadcast_too_old`
  const { data, error } = await createServiceRoleClient()
    .from('system_errors')
    .select('details')
    .like('operation', `${operation}:%`)
    .order('timestamp', { ascending: false })
    .limit(1000)
  // Without the earlier incidents this would repeat every few minutes. The next run asks again.
  if (error) return

  const reported = new Set(
    (data ?? []).flatMap((row) => (row.details as { broadcastIds?: string[] } | null)?.broadcastIds ?? [])
  )
  for (const group of chunkIds(ids.filter((id) => !reported.has(id)), IDS_PER_INCIDENT)) {
    await logSystemError({
      severity: 'warning',
      category: 'cron',
      // The id keeps this incident apart from the earlier ones, which the logger would add it to.
      operation: `${operation}:${group[0]}`,
      message:
        `${group.length} ${kind === 'email' ? 'email' : 'in-app'} broadcast(s) are more than 48 hours old and were not sent. ` +
        'Nobody was contacted. Open them in the admin console to send or cancel them.',
      details: { broadcastIds: group },
    })
  }
}
