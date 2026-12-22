/**
 * What the admin console stores about an email broadcast in `recipient_filters`, next to the
 * audience. This site reads it and never writes that column once a broadcast has left the draft
 * state (see `lib/admin/broadcast-state.ts` in the admin repository).
 *
 * - `cancelledAt`: cancelled, whatever the status says. A run that was under way during the
 *   cancel can have written a status over it.
 * - `sendingFrom: 'admin'`: the console is sending it. The status says `paused` so that the
 *   scheduled job leaves it alone, but its emails are not on hold.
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
