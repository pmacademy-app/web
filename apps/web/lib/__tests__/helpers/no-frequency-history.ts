/**
 * Stands in for `lib/notifications/frequency-cap` in suites whose fake database cannot answer
 * its reads and which are not about the per-learner limit (that has its own suite).
 */
export async function loadFrequencyHistory(_supabase: unknown, userIds: string[]) {
  return new Map(userIds.map((id) => [id, { emails: [] }]))
}

export const isFrequencyCapped = () => false
export const wouldBlockRecap = () => false
