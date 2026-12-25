/**
 * The learner's own entry on `email_suppressions`. Service role: the table has no learner
 * policies, so callers pass the address of the signed-in learner, never one from a request body.
 */
import { createServiceRoleClient } from '@/lib/supabase'

/** The entry for this (lowercased) address, or null. Throws when the list cannot be read. */
export async function readSuppression(email: string) {
  const { data, error } = await createServiceRoleClient()
    .from('email_suppressions')
    .select('reason')
    .eq('email', email)
    .maybeSingle()
  if (error) throw new Error(`suppression read failed: ${error.message}`)
  return data
}

/**
 * Removes the learner's own unsubscribe. The `reason` filter is what keeps a bounce or a spam
 * complaint in place. Returns false when the delete failed.
 */
export async function liftOwnUnsubscribe(email: string): Promise<boolean> {
  const { error } = await createServiceRoleClient()
    .from('email_suppressions')
    .delete()
    .eq('email', email)
    .eq('reason', 'user_unsubscribe')
  return !error
}
