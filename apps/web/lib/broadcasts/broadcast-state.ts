/**
 * What the admin console stores about an email broadcast in `recipient_filters`, next to the
 * audience. This site reads it and never writes that column once a broadcast has left the draft
 * state (see `lib/admin/broadcast-state.ts` in the admin repository).
 *
 * - `cancelledAt`: cancelled, whatever the status says. A run that was under way during the
 *   cancel can have written a status over it.
 * - `sendingFrom: 'admin'`: the console is sending it. The status says `paused` so that the
 *   scheduled job leaves it alone, but its emails are not on hold.
 * - `sourceFilters`: the audience the admin chose, once the people were worked out from it.
 * - `content`: the text of a campaign (`marketing.campaign`).
 * - `repeat`: `weekly` or `monthly`. When this one is done, the next one is added.
 */
export interface BroadcastState {
  status: string
  recipient_filters: unknown
}

const marksOf = (broadcast: BroadcastState) =>
  (broadcast.recipient_filters ?? {}) as { cancelledAt?: string; sendingFrom?: string }

export const isCancelled = (broadcast: BroadcastState): boolean =>
  broadcast.status === 'cancelled' || Boolean(marksOf(broadcast).cancelledAt)

/** True while the emails it has queued must wait. */
export const isOnHold = (broadcast: BroadcastState): boolean =>
  broadcast.status === 'paused' && marksOf(broadcast).sendingFrom !== 'admin'

export const CAMPAIGN_TEMPLATE = 'marketing.campaign'
const CONTENT_FIELDS = ['subject', 'heading', 'message', 'buttonLabel', 'buttonUrl'] as const

/** The text of a campaign, or null when it has none that can be sent. */
export function campaignContent(filters: unknown): Record<string, string> | null {
  const stored = (filters as { content?: Record<string, unknown> } | null)?.content
  const content: Record<string, string> = {}
  for (const field of CONTENT_FIELDS) {
    const value = stored?.[field]
    if (typeof value === 'string' && value.trim()) content[field] = value
  }
  return content.subject && content.heading && content.message ? content : null
}

/** One week or one month later at the same time (UTC). The 31st becomes the last day of a shorter month. */
export function nextOccurrence(scheduledAt: string, repeat: 'weekly' | 'monthly'): string {
  const next = new Date(scheduledAt)
  if (repeat === 'weekly') {
    next.setUTCDate(next.getUTCDate() + 7)
    return next.toISOString()
  }
  const day = next.getUTCDate()
  next.setUTCDate(1)
  next.setUTCMonth(next.getUTCMonth() + 1)
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate()
  next.setUTCDate(Math.min(day, lastDay))
  return next.toISOString()
}

/**
 * What the next broadcast of a series stores, or null when there is none. The people are worked
 * out again from the filters. Without `sourceFilters` nobody knows who it was meant for.
 */
export function nextInSeries(broadcast: { scheduled_at: string | null; recipient_filters: unknown }) {
  const { repeat, sourceFilters, content } = (broadcast.recipient_filters ?? {}) as {
    repeat?: unknown
    sourceFilters?: Record<string, unknown>
    content?: unknown
  }
  if (repeat !== 'weekly' && repeat !== 'monthly') return null
  if (!sourceFilters || typeof sourceFilters !== 'object' || !broadcast.scheduled_at) return null
  return {
    scheduled_at: nextOccurrence(broadcast.scheduled_at, repeat),
    recipient_filters: { ...sourceFilters, sourceFilters, repeat, ...(content ? { content } : {}) },
  }
}
