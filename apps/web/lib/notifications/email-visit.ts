import { after } from 'next/server'

import { log } from '@/lib/monitoring/log'
import { isMissingTable } from '@/lib/retention/sweep'
import { createServiceRoleClient } from '@/lib/supabase'

const LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000

/** Marks this learner's recent, not yet signed-in email visits as signed in. Never throws. */
export async function recordEmailSignIn(userId: string): Promise<void> {
  try {
    const { error } = await createServiceRoleClient()
      .from('email_visits')
      .update({ signed_in_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('signed_in_at', null)
      .gte('first_visit_at', new Date(Date.now() - LOOKBACK_MS).toISOString())
    if (error && !isMissingTable(error)) log.warn('email_visit.sign_in_failed', { code: error.code })
  } catch (err) {
    log.warnException('email_visit.sign_in_failed', err)
  }
}

/** recordEmailSignIn once the sign-in response has gone out. */
export function recordEmailSignInAfter(userId: string): void {
  const run = () => recordEmailSignIn(userId)
  try {
    after(run)
  } catch {
    // No request scope (unit tests).
    void run()
  }
}
