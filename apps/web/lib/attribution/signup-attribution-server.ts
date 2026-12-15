import { AsyncLocalStorage } from 'node:async_hooks'
import type { SupabaseClient } from '@supabase/supabase-js'
import { log } from '@/lib/monitoring/log'
import type { SignupAttribution } from './signup-attribution'

// ── Carrying attribution to the 'signup' product event ───────────────────────
//
// The event is written inside `ensureUserProfile` (lib/auth.ts), which the signup
// route calls. Rather than widen that signature, the route runs the call inside this
// async scope and `trackProductEvent` merges the values into the 'signup' event only.

const scope = new AsyncLocalStorage<SignupAttribution>()

export function runWithSignupAttribution<T>(attr: SignupAttribution | null, fn: () => T): T {
  return attr ? scope.run(attr, fn) : fn()
}

export function currentSignupAttribution(): SignupAttribution | null {
  return scope.getStore() ?? null
}

// ── Best-effort column write ─────────────────────────────────────────────────

/** Postgres undefined_column, and PostgREST's "column not in schema cache". */
const COLUMN_MISSING_CODES = new Set(['42703', 'PGRST204'])

/**
 * Writes the attribution columns on `public.users` after the row exists.
 *
 * The columns come from a migration that is not applied yet, so a missing column is
 * expected and silent. Every failure is swallowed: this must never block or fail a
 * signup. Resolves true only when the update was accepted. Values are never logged.
 */
export async function persistSignupAttribution(
  // Loosely typed: the generated Database types do not know the columns until the
  // migration is applied and the types are regenerated.
  supabase: Pick<SupabaseClient, 'from'>,
  userId: string,
  attr: SignupAttribution | null | undefined
): Promise<boolean> {
  if (!attr) return false
  const row: Record<string, string> = {}
  if (attr.source) row.signup_source = attr.source
  if (attr.medium) row.signup_medium = attr.medium
  if (attr.campaign) row.signup_campaign = attr.campaign
  if (attr.content) row.signup_content = attr.content
  if (attr.heardFrom) row.signup_heard_from = attr.heardFrom
  if (Object.keys(row).length === 0) return false

  try {
    const { error } = await supabase.from('users').update(row).eq('id', userId)
    if (!error) return true
    if (!(error.code && COLUMN_MISSING_CODES.has(error.code))) {
      log.warn('auth.signup.attribution_write_failed', { code: error.code ?? 'unknown' })
    }
    return false
  } catch {
    return false
  }
}
