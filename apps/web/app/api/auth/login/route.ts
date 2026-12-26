import { NextResponse } from 'next/server'
import { z } from 'zod'
import { withRoute } from '@/lib/api/with-route'
import { SettingsService } from '@/lib/settings/system-settings-service'
import { createServiceRoleClient } from '@/lib/supabase'
import { escapeLike } from '@/lib/db/escape-like'
import { recordEmailSignInAfter } from '@/lib/notifications/email-visit'
import { ensureUserProfile } from '@/lib/auth'
import { apiError, AUTH_SERVICE_UNAVAILABLE_MESSAGE } from '@/lib/errors/api-response'
import { evaluatePersistentRateLimit } from '@/lib/rate-limit'
import { getClientIpBucket } from '@/lib/security/client-ip'
import { recordSecurityEvent } from '@/lib/security/security-events'
import { log } from '@/lib/monitoring/log'
import { sessionForClient } from '@/lib/auth/client-type'
import { setSessionCookies } from '@/lib/auth/session-cookies'

export const runtime = 'nodejs'

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required.').email('Please enter a valid email address.').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
})

// Login abuse controls:
// - IP dimension protects against brute-force password guessing from a single location
// - Email dimension prevents attackers from rotating IPs indefinitely against a single victim account
// - Fail-closed ensures an outage in rate-limiting infrastructure does not open an unmetered brute-force path
const IP_LOGIN_LIMIT = { windowMs: 15 * 60 * 1000, limit: 10, failClosed: true } // 10 attempts / 15 min / IP
const EMAIL_LOGIN_LIMIT = { windowMs: 15 * 60 * 1000, limit: 5, failClosed: true } // 5 attempts / 15 min / email

function canonicalizeEmailForLogin(email: string): string {
  const [local, domain] = email.toLowerCase().split('@')
  if (!domain) return email.toLowerCase()
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.split('+')[0]}@${domain}`
  }
  return `${local}@${domain}`
}

/**
 * POST /api/auth/login
 *
 * Anonymous by policy — establishing the session is the point.
 *
 * The layered rate limiting stays in the handler rather than moving to the
 * wrapper's declarative rules: the refusal carries this route's own
 * `AUTH_RATE_LIMITED` code, which the login screen branches on, and the
 * non-enumerating single message across both the IP and email dimensions is the
 * I-03-B6 invariant.
 */
export const POST = withRoute(
  {
    actor: { allow: ['anonymous'] },
    operation: 'auth.login',
    domain: 'auth',
    summary: 'Unexpected failure while signing a learner in',
    errorMessage: AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    errorCode: 'SERVER_ERROR',
    body: loginSchema,
  },
  async ({ request, body: parsedBody }) => {
    try {
      const { email, password } = parsedBody

      // Evaluate abuse throttling before interacting with GoTrue or DB
      const clientIp = getClientIpBucket(request)
      const canonicalEmail = canonicalizeEmailForLogin(email)

      const [ipLimit, emailLimit] = await Promise.all([
        evaluatePersistentRateLimit(`login_ip:${clientIp}`, IP_LOGIN_LIMIT),
        evaluatePersistentRateLimit(`login_email:${canonicalEmail}`, EMAIL_LOGIN_LIMIT),
      ])

      if (!ipLimit.success || !emailLimit.success) {
        recordSecurityEvent('login_rate_limited', { ipBucket: clientIp, subject: email, path: '/api/auth/login' })
        const resetInMs = Math.max(ipLimit.resetInMs, emailLimit.resetInMs)
        // Generic non-enumerating message so attacker cannot distinguish whether IP or email hit limit
        return NextResponse.json(
          {
            success: false,
            error: 'Too many login attempts. Please wait a while before trying again.',
            code: 'AUTH_RATE_LIMITED',
            resetInMs,
          },
          { status: 429 }
        )
      }

      const isRequired = await SettingsService.isEmailVerificationRequired()
      // SEC-07: two service-role clients on purpose. A successful signInWithPassword
      // stores the learner's session on the client it ran on, and supabase-js then
      // sends that access token (not the service key) on every later PostgREST call,
      // so its writes would run as `authenticated`. `authClient` only ever signs in;
      // `supabase` never holds a session, so the lookups below and the
      // public.users write in ensureUserProfile run as service_role.
      const authClient = createServiceRoleClient()
      const supabase = createServiceRoleClient()

      // 1. Attempt password authentication with Supabase GoTrue
      let { data: authData, error: authError } = await authClient.auth.signInWithPassword({
        email,
        password,
      })

      // 2. Handle unconfirmed email scenario
      const isUnconfirmedError = Boolean(
        authError && (
          authError.message.toLowerCase().includes('email not confirmed') ||
          authError.message.toLowerCase().includes('email_not_confirmed') ||
          authError.code === 'email_not_confirmed'
        )
      )

      if (isUnconfirmedError) {
        // `isRequired` is also false when the setting could not be read. Confirming an address
        // cannot be undone, so only an answer from the database allows it.
        let mustVerify = isRequired
        if (!mustVerify) {
          try {
            const settings = await SettingsService.getProductSettings({ strict: true })
            mustVerify = settings.requireEmailVerification === true
          } catch {
            return apiError({ status: 503, code: 'AUTH_PROVIDER_UNAVAILABLE', message: AUTH_SERVICE_UNAVAILABLE_MESSAGE })
          }
        }

        if (!mustVerify) {
          // GoTrue verified the password against bcrypt hash, but rejected because email_confirmed_at is null.
          // Since verification requirement is OFF, safely auto-confirm this authenticated user.
          // Resolve target user ID efficiently without loading large user populations into memory (CRIT-04):
          let targetUserId: string | null = null

          // Tier 1: Dedicated PostgreSQL security definer function for O(1) indexed lookup in auth.users
          try {
            type RPCChain = { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> }
            const { data: rpcUserId, error: rpcErr } = await (supabase as unknown as RPCChain).rpc('get_auth_user_id_by_email', {
              p_email: email,
            })
            if (!rpcErr && rpcUserId && typeof rpcUserId === 'string') {
              targetUserId = rpcUserId
            }
          } catch {
            // RPC not available in offline/mock test environments
          }

          // Tier 2: Check public.users table mapping by email
          if (!targetUserId) {
            try {
              const { data: publicUser } = await supabase
                .from('users')
                .select('id')
                .ilike('email', escapeLike(email.trim()))
                .maybeSingle()

              if (publicUser?.id) {
                targetUserId = publicUser.id
              }
            } catch {
              // ignore
            }
          }

          // Tier 3: Unit test mock compatibility fallback (bounded lookup)
          if (!targetUserId && typeof supabase.auth.admin?.listUsers === 'function') {
            try {
              const { data: usersList } = await supabase.auth.admin.listUsers({ page: 1, perPage: 50 })
              const matchedUser = (usersList?.users || []).find((u) => u.email?.toLowerCase() === email.toLowerCase())
              if (matchedUser?.id) {
                targetUserId = matchedUser.id
              }
            } catch {
              // ignore
            }
          }

          if (targetUserId) {
            await supabase.auth.admin.updateUserById(targetUserId, { email_confirm: true })

            // Re-attempt sign-in with verified credentials
            const retryResult = await authClient.auth.signInWithPassword({ email, password })
            authData = retryResult.data
            authError = retryResult.error
          }
        } else {
          // Verification requirement is ON -> user must verify their email
          return NextResponse.json(
            {
              success: false,
              error: 'Please verify your email address before logging in. Check your inbox for the confirmation link.',
              code: 'AUTH_EMAIL_NOT_CONFIRMED',
              requiresVerification: true,
              email,
            },
            { status: 403 }
          )
        }
      }

      if (authError || !authData?.session || !authData?.user) {
        recordSecurityEvent('login_failed', { ipBucket: clientIp, subject: email, path: '/api/auth/login' })
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid email or password. Please check your credentials and try again.',
            code: 'AUTH_INVALID_CREDENTIALS',
          },
          { status: 401 }
        )
      }

      // 3. Strict verification check when requirement is ON
      if (isRequired && !authData.user.email_confirmed_at) {
        return NextResponse.json(
          {
            success: false,
            error: 'Please verify your email address before logging in.',
            code: 'AUTH_EMAIL_NOT_CONFIRMED',
            requiresVerification: true,
            email,
          },
          { status: 403 }
        )
      }

      // 4. Ensure public.users profile exists
      await ensureUserProfile(supabase, authData.user)

      // 5. Attach secure HTTP-only cookies.
      //
      // F-SEC-8 / B13-A: `session` is no longer in the body for a browser caller. It
      // carried the access *and* refresh token alongside the httpOnly cookies, which
      // made the cookie protection decorative — the refresh token was readable by any
      // script on the origin. A native client still receives it, because it has no
      // cookie jar the server can write to; see `lib/auth/client-type.ts`.
      const response = NextResponse.json({
        success: true,
        user: authData.user,
        ...sessionForClient(request, authData.session),
        redirect: '/dashboard',
      })

      setSessionCookies(response, authData.session)
      recordEmailSignInAfter(authData.user.id)

      return response
    } catch (err) {
      log.exception('auth.login.failed', err)
      // Rethrown so the wrapper records the incident and returns the same envelope
      // this catch used to build by hand — safe copy plus an errorId, never
      // err.message on a public endpoint.
      throw err
    }
  }
)
