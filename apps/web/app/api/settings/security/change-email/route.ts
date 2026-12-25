import { after, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { createServiceRoleClient } from '@/lib/supabase'
import { hasPasswordIdentity, type ServiceClient } from '@/lib/auth/oauth-account-guard'
import { requireUserId } from '@/lib/api/actor'
import { RouteError, withRoute } from '@/lib/api/with-route'
import { parseBody } from '@/lib/api/contracts/body'
import { changeEmailBodySchema } from '@/lib/api/contracts/settings'
import { evaluateRateLimit } from '@/lib/rate-limit'
import { logSystemError } from '@/lib/monitoring/logger'
import { appUrl } from '@/lib/hosts'

export const runtime = 'nodejs'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Maps a Supabase Auth `updateUser({ email })` failure to safe, authored copy.
 * Returns `null` for anything not recognized so the caller can rethrow it — an
 * unmapped error is a genuine fault, not a user-facing one, and must go through
 * `withRoute`'s generic handling rather than reach the client as raw provider text.
 */
function describeEmailUpdateError(error: { code?: string; message?: string }): string | null {
  switch (error.code) {
    case 'email_exists':
    case 'identity_already_exists':
    case 'email_conflict_identity_not_deletable':
      return 'This email address is already associated with another account.'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Please enter a valid email address.'
    case 'over_email_send_rate_limit':
      return 'Too many email change attempts. Please try again later.'
    default:
      break
  }

  // Some providers/mocks report the same conditions without a stable `code`.
  if (/already.*registered|already.*exists/i.test(error.message || '')) {
    return 'This email address is already associated with another account.'
  }

  return null
}

/**
 * Google-only accounts have no password to re-verify, so the usual "current password"
 * errors would be misleading. Only reached after a password check has already failed.
 */
/**
 * Whether the account can re-verify with a password: an 'email' identity, or the
 * app_metadata.password_set flag that update-password and change-password record (a Google
 * account that set a password via the reset link gets no 'email' identity). TRUE on any lookup
 * failure so an outage falls back to the plain password check.
 */
async function accountHasPassword(admin: ServiceClient, userId: string): Promise<boolean> {
  try {
    const { data, error } = await admin.auth.admin.getUserById(userId)
    if (error || !data?.user) return true
    return hasPasswordIdentity(data.user)
  } catch {
    return true
  }
}

function passwordNotSetResponse() {
  return NextResponse.json(
    {
      success: false,
      code: 'PASSWORD_NOT_SET',
      error: 'Your account signs in with Google. Set a password from the reset password link first.',
    },
    { status: 400 }
  )
}

/**
 * GET returns the authenticated user's current email (for display in Settings → Security)
 * and whether the account has a password, so the UI can show "Managed by Google".
 * `hasPassword` is true when the lookup fails, matching the pre-Google behaviour.
 */
export const GET = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'settings.security.read_email',
    domain: 'auth',
    summary: 'Unexpected failure reading the learner email address',
  },
  async ({ actor }) => {
    const email = actor.kind === 'learner' ? actor.email : null
    if (!email) {
      throw new RouteError(401, 'UNAUTHORIZED', 'Authentication required.')
    }

    const hasPassword = await accountHasPassword(createServiceRoleClient(), requireUserId(actor))
    return NextResponse.json({ success: true, email, hasPassword })
  }
)

/**
 * POST initiates a secure email address change.
 *
 * Reuses Supabase Auth's native email-change confirmation flow end-to-end
 * (the same `send-email-hook` / `/api/auth/callback` pipeline already used
 * for signup verification) rather than building a custom OTP/token system:
 * `auth.updateUser({ email })`, called with the user's own session (not the
 * service-role client), triggers Supabase's standard confirmation email(s).
 * The actual `auth.users.email` change — and the `public.users.email` sync —
 * only happens once the user clicks the confirmation link.
 */
export const POST = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'settings.security.change_email',
    domain: 'auth',
    summary: 'Unexpected failure changing a learner email address',
  },
  async ({ request, actor }) => {
  try {
    const contentType = request.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      return NextResponse.json(
        { success: false, error: 'Unsupported Content-Type. Expected application/json' },
        { status: 415 }
      )
    }

    const userId = requireUserId(actor)
    const userEmail = actor.kind === 'learner' ? actor.email : null
    if (!userEmail) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Authenticated session required.' },
        { status: 401 }
      )
    }

    // Hand-parsed on purpose: the 415, the "Invalid JSON payload" 400 and the
    // password-not-set reply are copy the security tab shows. A parsed body is still
    // type-checked, so a non-string field is a 400 rather than a crash at `.trim()`.
    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 })
    }
    const parsed = parseBody(changeEmailBodySchema, raw)
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 })
    }
    const body = parsed.data

    const currentPassword = body.currentPassword
    const newEmail = (body.newEmail || '').trim().toLowerCase()

    if (!currentPassword || typeof currentPassword !== 'string' || !currentPassword.trim()) {
      if (!(await accountHasPassword(createServiceRoleClient(), userId))) {
        return passwordNotSetResponse()
      }
      return NextResponse.json({ success: false, error: 'Current password is required to change your email.' }, { status: 400 })
    }

    if (!newEmail || !EMAIL_REGEX.test(newEmail)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 })
    }

    if (newEmail === userEmail.trim().toLowerCase()) {
      return NextResponse.json({ success: false, error: 'This is already your current email address.' }, { status: 400 })
    }

    // Rate-limit change requests to slow account-takeover / enumeration attempts.
    const rateCheck = await evaluateRateLimit(`change_email_${userId}`, { limit: 5, windowMs: 60 * 60 * 1000 })
    if (!rateCheck.success) {
      return NextResponse.json(
        { success: false, error: 'Too many email change attempts. Please try again later.' },
        { status: 429 }
      )
    }

    // SEC-07: two service-role clients on purpose, as in the login route. A successful
    // signInWithPassword stores the learner's session on the client it ran on, and supabase-js
    // then sends that access token (not the service key) on every later PostgREST call, so a
    // lookup through it runs as `authenticated` under RLS and cannot see other learners' rows.
    // `authClient` only re-verifies the password; `admin` never holds a session.
    const authClient = createServiceRoleClient()
    const admin = createServiceRoleClient()

    // 1. Re-authenticate with current password (defense against session hijacking).
    const { error: verifyError } = await authClient.auth.signInWithPassword({
      email: userEmail,
      password: currentPassword,
    })

    if (verifyError) {
      if (!(await accountHasPassword(admin, userId))) {
        return passwordNotSetResponse()
      }
      return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 400 })
    }

    // 2. Reject if the new email is already associated with another account.
    // (Supabase Auth independently enforces this too — this is the faster,
    // friendlier error path; defense in depth, not the only check.)
    //
    // Exact match on the already-lowercased `newEmail`, not `.ilike()`: an ILIKE
    // pattern treats `%`/`_` in the caller-supplied value as wildcards, which
    // would let an authenticated caller probe for other accounts' email
    // addresses via the 409 response. Emails are stored lowercase at signup, so
    // an exact match on the canonicalized value preserves the intended
    // case-insensitive comparison without passing user input through as a
    // pattern.
    //
    // The lookup runs on `admin` (service role), never on `authClient`: as the signed-in
    // learner, RLS would hide every other account's row and this 409 could never fire.
    const { data: existing } = await admin
      .from('users')
      .select('id')
      .eq('email', newEmail)
      .maybeSingle()

    if (existing && existing.id !== userId) {
      return NextResponse.json(
        { success: false, error: 'This email address is already associated with another account.' },
        { status: 409 }
      )
    }

    // 3. Trigger Supabase Auth's native email-change confirmation flow, acting
    // as the user's own session (required so this is a genuine self-service
    // change, not an admin-forced one, and so the standard confirmation email
    // actually fires).
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('sb-access-token')?.value
    const refreshToken = cookieStore.get('sb-refresh-token')?.value

    if (!accessToken || !refreshToken) {
      return NextResponse.json({ success: false, error: 'Your session has expired. Please sign in again.' }, { status: 401 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !anonKey) {
      throw new Error('Missing Supabase environment variables.')
    }

    const sessionClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } })
    const { error: sessionError } = await sessionClient.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })

    if (sessionError) {
      return NextResponse.json({ success: false, error: 'Your session has expired. Please sign in again.' }, { status: 401 })
    }

    const { error: updateError } = await sessionClient.auth.updateUser(
      { email: newEmail },
      { emailRedirectTo: appUrl('/email-verified') }
    )

    if (updateError) {
      after(() => logSystemError({
        severity: 'warning',
        category: 'auth',
        operation: 'settings_email_change_failure',
        message: updateError.message,
      }))

      const safeMessage = describeEmailUpdateError(updateError)
      if (safeMessage) {
        return NextResponse.json({ success: false, error: safeMessage }, { status: 400 })
      }
      // Unrecognized failure: rethrown so the wrapper genericizes it rather than
      // forwarding raw provider text (N-3 / audit finding D-4).
      throw updateError
    }

    return NextResponse.json({
      success: true,
      message: `Check ${newEmail} for a confirmation link. If ${userEmail} gets one too, open both. Your email changes after the last confirmation.`,
    })
  } catch (error: unknown) {
    // Rethrown so the wrapper genericises it; this branch previously returned
    // error.message to an authenticated learner (N-3).
    throw error
  }
  }
)
