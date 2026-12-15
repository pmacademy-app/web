import { after, NextResponse } from 'next/server'
import { z } from 'zod'
import { withRoute } from '@/lib/api/with-route'
import { SettingsService } from '@/lib/settings/system-settings-service'
import { createServiceRoleClient } from '@/lib/supabase'
import { ensureUserProfile, SIGNUP_CONSENT_APP_METADATA_KEY } from '@/lib/auth'
import { createReferralAttribution, isPlausibleReferralCode } from '@/lib/referral/referral-service'
import { apiClassifiedAuthError, AUTH_SERVICE_UNAVAILABLE_MESSAGE } from '@/lib/errors/api-response'
import { evaluatePersistentRateLimit } from '@/lib/rate-limit'
import { getClientIpBucket, getTrustedClientIp } from '@/lib/security/client-ip'
import { recordSecurityEvent } from '@/lib/security/security-events'
import { EmailAutomationsService } from '@/lib/notifications/automations/service'
import { verifyTurnstileToken, evaluateSiteverifyBudget } from '@/lib/security/turnstile'
import { log } from '@/lib/monitoring/log'
import { logSystemError } from '@/lib/monitoring/logger'
import { sessionForClient } from '@/lib/auth/client-type'
import { setSessionCookies } from '@/lib/auth/session-cookies'
import {
  SIGNUP_GLOBAL_LIMIT_KEY,
  AGGREGATE_SIGNUP_WINDOW_MS,
  aggregateSignupCeiling,
} from '@/lib/auth/signup-limits'
import { buildConsentRecord, MINIMUM_SIGNUP_AGE } from '@/lib/legal/consent'
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE } from '@/lib/auth/password-policy'
import { fullNameSchema } from '@/lib/auth/full-name'
import { sanitizeSignupAttribution } from '@/lib/attribution/signup-attribution'
import { persistSignupAttribution, runWithSignupAttribution } from '@/lib/attribution/signup-attribution-server'

export const runtime = 'nodejs'

const signupSchema = z.object({
  // Letters, marks, spaces, apostrophes, hyphens and periods only: see lib/auth/full-name.ts.
  name: fullNameSchema,
  email: z.string().min(1, 'Email is required.').email('Please enter a valid email address.').trim().toLowerCase(),
  password: z.string().min(MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE),
  refCode: z.string().optional().nullable(),
  // Signup source (utm_* from the signup URL plus the optional "how did you hear"
  // answer). Deliberately untyped here: it is sanitized field by field below, and a
  // malformed value must never be a reason to reject a signup.
  attribution: z.unknown().optional(),
  turnstileToken: z.string().min(1, 'Security verification is required.'),
  // Both are required and must be literally `true`. A missing or false value is a
  // 400 from the wrapper's body validation, so an account cannot be created
  // without the agreement the Terms claim is given "by creating an account".
  acceptedTerms: z.literal(true, {
    error: 'You must accept the Terms of Service and Privacy Policy to create an account.',
  }),
  confirmedMinimumAge: z.literal(true, {
    error: `You must confirm you are at least ${MINIMUM_SIGNUP_AGE} years old to create an account.`,
  }),
})

// Signup abuse controls.
//
// 2026-09-06: unrestricted signup allowed ~1,200+ accounts in under 24h, each firing
// a welcome email and exhausting the Brevo quota. The per-IP and per-email limits
// below were the response.
//
// 2026-09-09: the same campaign returned and got through anyway. Both limits were
// keyed on values the attacker controls — the client-supplied `X-Forwarded-For` and
// the email address itself — so rotating either one bought a fresh budget. The three
// controls now applied are layered so that defeating one does not defeat the others:
//
//   per-IP        — trusted, platform-derived address; header spoofing no longer works
//   per-email     — canonicalized, so `+tag` aliases share one bucket
//   aggregate     — one platform-wide counter that NO rotation can escape
//
// All three fail closed: a limiter outage must not reopen the path that spends money.
const IP_SIGNUP_LIMIT = { windowMs: 15 * 60 * 1000, limit: 5, failClosed: true } // 5 signups / 15 min / IP
const EMAIL_SIGNUP_LIMIT = { windowMs: 24 * 60 * 60 * 1000, limit: 3, failClosed: true } // 3 / 24h / canonical email

// The platform-wide hourly ceiling (`signup_global`) lives in lib/auth/signup-limits.ts,
// shared with the Google OAuth callback so both signup methods draw on one bucket.

/**
 * Whether a GoTrue error means the email already has an account.
 *
 * GoTrue's wording differs by endpoint and version: `signUp` has said "User already
 * registered", while `admin.createUser` says "A user with this email address has already
 * been registered" (code `email_exists`, HTTP 422). Matching the code first and the
 * message as a fallback keeps both flows on the non-enumerating response.
 */
const EXISTING_ACCOUNT_CODES = new Set(['email_exists', 'user_already_exists'])
const EXISTING_ACCOUNT_MESSAGE = /already (been )?registered|already in use|already exists/i

function isExistingAccountError(error: { message?: string | null; code?: string | null } | null | undefined): boolean {
  if (!error) return false
  if (error.code && EXISTING_ACCOUNT_CODES.has(error.code)) return true
  return EXISTING_ACCOUNT_MESSAGE.test(error.message ?? '')
}

/**
 * Collapses `name+tag@gmail.com` / `name+tag@googlemail.com` down to `name@gmail.com`
 * so the "+" alias trick (used to mass-create accounts from one inbox) can't dodge
 * the per-email rate limit by generating unlimited unique-looking addresses.
 */
function canonicalizeEmailForRateLimit(email: string): string {
  const [local, domain] = email.toLowerCase().split('@')
  if (!domain) return email.toLowerCase()
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.split('+')[0]}@${domain}`
  }
  return `${local}@${domain}`
}

/**
 * POST /api/auth/signup
 *
 * Anonymous by policy. Every abuse control below stays inside the handler on
 * purpose: their **order** is the security property, and the wrapper's declarative
 * rate limiting evaluates all rules in one phase, which would change it.
 *
 * The order is: platform signup switch, then per-IP limit, then the Siteverify
 * budget, then the Turnstile challenge, and only then the per-email and aggregate
 * limits. Each cheap gate runs before the one that spends money or holds an
 * invocation open on an outbound Cloudflare call. All three limiters fail closed.
 */
export const POST = withRoute(
  {
    actor: { allow: ['anonymous'] },
    operation: 'auth.signup',
    domain: 'auth',
    summary: 'Unexpected failure while registering a learner',
    errorMessage: AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    errorCode: 'SERVER_ERROR',
    body: signupSchema,
  },
  async ({ request, body: parsedBody }) => {
    try {
      const { name, email, password, turnstileToken } = parsedBody

      // Timestamps and document versions are minted server-side. A client-supplied
      // version would let a caller claim consent to a document that was never shown.
      const consent = buildConsentRecord()
      const attribution = sanitizeSignupAttribution(parsedBody.attribution)
      const refCode = parsedBody.refCode || request.cookies.get('prodily_referrer')?.value || null

      // Check both platform behavior controls in a single DB call. This is the
      // coarsest, cheapest gate, so it runs first — while signups are closed
      // platform-wide, a request should be rejected immediately without also
      // consuming per-IP/per-email rate-limit budget for an attempt that was
      // never going to be allowed through anyway.
      const productSettings = await SettingsService.getProductSettings()

      // Backend enforcement of Allow Signups setting.
      // Do NOT rely only on hiding the signup form — the API must reject directly too.
      if (!productSettings.allowSignups) {
        recordSecurityEvent('signup_blocked', { ipBucket: getClientIpBucket(request), subject: email, path: '/api/auth/signup' })
        return NextResponse.json(
          {
            error: 'New learner registrations are currently closed. Please check back later.',
            code: 'SIGNUPS_DISABLED',
          },
          { status: 403 }
        )
      }

      const clientIp = getClientIpBucket(request)

      // Phase 1 Rate Limiting: IP-level throttle protects Cloudflare Siteverify from single-IP floods
      const ipLimit = await evaluatePersistentRateLimit(`signup_ip:${clientIp}`, IP_SIGNUP_LIMIT)
      if (!ipLimit.success) {
        recordSecurityEvent('signup_blocked', { ipBucket: getClientIpBucket(request), subject: email, path: '/api/auth/signup' })
        return NextResponse.json(
          {
            error: 'Too many registration attempts. Please wait a while before trying again.',
            code: 'RATE_LIMITED',
            resetInMs: ipLimit.resetInMs,
          },
          { status: 429 }
        )
      }

      // Platform-wide Siteverify ceiling. The per-IP limiter above bounds one source;
      // this bounds a distributed campaign, which would otherwise turn every rotated
      // address into another outbound Cloudflare call holding an invocation open.
      const siteverifyBudget = await evaluateSiteverifyBudget()
      if (!siteverifyBudget.success) {
        // Same undifferentiated 429 as the other limiters — which ceiling was hit is not
        // the caller's business, and the response contract is identical either way.
        recordSecurityEvent('signup_blocked', { ipBucket: getClientIpBucket(request), subject: email, path: '/api/auth/signup' })
        return NextResponse.json(
          {
            error: 'Too many registration attempts. Please wait a while before trying again.',
            code: 'RATE_LIMITED',
            resetInMs: siteverifyBudget.resetInMs,
          },
          { status: 429 }
        )
      }

      // Bot challenge verification: must pass before email or global quotas are consumed.
      // Cloudflare receives the trusted address only — never the `unresolved` bucket
      // sentinel, which Siteverify would reject as a malformed `remoteip`.
      const turnstileResult = await verifyTurnstileToken(turnstileToken, getTrustedClientIp(request) ?? undefined)
      if (!turnstileResult.success) {
        if (turnstileResult.code === 'CAPTCHA_UNAVAILABLE') {
          return NextResponse.json(
            {
              error: 'Security verification is temporarily unavailable. Please try again in a few moments.',
              code: 'CAPTCHA_UNAVAILABLE',
            },
            { status: 503 }
          )
        }
        recordSecurityEvent('turnstile_failed', { ipBucket: getClientIpBucket(request), subject: email, path: '/api/auth/signup' })
        return NextResponse.json(
          {
            error: 'Security verification failed. Please try again.',
            code: 'CAPTCHA_FAILED',
          },
          { status: 400 }
        )
      }

      // Phase 2 Rate Limiting: Per-email and global ceilings are evaluated ONLY after
      // Turnstile challenge verification succeeds. This ensures bad CAPTCHA tokens cannot be
      // abused to lock out a victim's email or exhaust the platform-wide signup quota.
      const canonicalEmail = canonicalizeEmailForRateLimit(email)

      const dailyEmailLimit = await EmailAutomationsService.getState()
        .then((state) => state.dailyLimit)
        .catch(() => 100)

      const [emailLimit, aggregateLimit] = await Promise.all([
        evaluatePersistentRateLimit(`signup_email:${canonicalEmail}`, EMAIL_SIGNUP_LIMIT),
        evaluatePersistentRateLimit(SIGNUP_GLOBAL_LIMIT_KEY, {
          windowMs: AGGREGATE_SIGNUP_WINDOW_MS,
          limit: aggregateSignupCeiling(dailyEmailLimit),
          failClosed: true,
        }),
      ])

      if (!emailLimit.success || !aggregateLimit.success) {
        const resetInMs = Math.max(emailLimit.resetInMs, aggregateLimit.resetInMs)
        // One undifferentiated message for both. Telling a caller *which* limit
        // they hit would confirm whether the address is known to us and would let an
        // attacker measure the aggregate ceiling; the response contract is the same
        // 429 either way.
        recordSecurityEvent('signup_blocked', { ipBucket: getClientIpBucket(request), subject: email, path: '/api/auth/signup' })
        return NextResponse.json(
          {
            error: 'Too many registration attempts. Please wait a while before trying again.',
            code: 'RATE_LIMITED',
            resetInMs,
          },
          { status: 429 }
        )
      }

      const isRequired = productSettings.requireEmailVerification
      const supabase = createServiceRoleClient()
      const origin = request.headers.get('origin') || request.nextUrl.origin || 'http://localhost:3000'

      // Attacker-controlled input: validate the shape before it is carried anywhere.
      // An unrecognizable code is dropped rather than persisted into auth metadata.
      const safeRefCode = isPlausibleReferralCode(refCode) ? refCode.trim() : null

      if (isRequired) {
        // ── Flow A: Verification required (ON) ──────────────────────────────────
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // The referral code rides along in auth metadata and is redeemed after
            // verification (see `applyPendingReferral`). It is deliberately NOT acted on
            // here: attribution needs a `public.users` row, creating that row dispatches
            // the welcome email, and doing so for an unverified account turned a request
            // field into an email-sending trigger.
            // Consent rides in auth metadata alongside the referral code: under Flow A
            // the `public.users` row is not created until verification, and
            // `ensureUserProfile` recovers both at that point.
            data: {
              full_name: name,
              ...consent,
              ...(safeRefCode ? { pending_ref_code: safeRefCode } : {}),
            },
            emailRedirectTo: `${origin}/api/auth/callback?next=/verified`,
          },
        })

        const isExistingAccount =
          isExistingAccountError(error) ||
          Boolean(data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)

        if (isExistingAccount) {
          // Non-enumerating response: return the identical contract as a fresh registration.
          // Attacker cannot discern whether this email is already registered.
          // Legitimate users see the verification screen (which gives guidelines & login link).
          // CRITICAL: No profile creation, no attribution, and no welcome email is sent.
          return NextResponse.json({
            success: true,
            verificationRequired: true,
            email,
            message: 'Please check your email for the confirmation link.',
          })
        }

        if (error) {
          // Route the provider error through the existing classifier rather than
          // forwarding its message. The learner still gets the specific guidance
          // (weak password, rate limited) but never the raw Supabase/GoTrue text.
          return apiClassifiedAuthError({
            cause: error,
            context: 'signup',
            status: 400,
          })
        }

        // Owner decision (2026-12-15): email verification is permanently off, so this flow
        // is legacy and signup source is deliberately not recorded here.
        // No profile creation and no attribution here. Under Flow A the account does
        // not exist as far as the application is concerned until the learner clicks the
        // verification link, and `/api/auth/callback` does both at that point.

        // The consent record is trusted only from app_metadata, which only the service
        // role can write (`ensureUserProfile` ignores user_metadata, which a direct GoTrue
        // signUp can forge). Written on a separate session-less admin client. Best effort:
        // without it the learner is still created, just without a recorded consent.
        if (data?.user?.id) {
          try {
            const { error: consentError } = await createServiceRoleClient().auth.admin.updateUserById(data.user.id, {
              app_metadata: { [SIGNUP_CONSENT_APP_METADATA_KEY]: consent },
            })
            if (consentError) {
              log.warn('auth.signup.consent_app_metadata_failed', { userId: data.user.id })
            }
          } catch {
            log.warn('auth.signup.consent_app_metadata_failed', { userId: data.user.id })
          }
        }

        return NextResponse.json({
          success: true,
          verificationRequired: true,
          email,
          message: 'Please check your email for the confirmation link.',
        })
      } else {
        // ── Flow B: Verification NOT required (OFF) ─────────────────────────────
        // 1. Create confirmed user using Supabase Admin API
        const { data: createData, error: createError } = await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: name, ...consent },
          // Server-set copy of the consent record: the only source `ensureUserProfile`
          // trusts when the profile is created later (recovery path at first login).
          app_metadata: { [SIGNUP_CONSENT_APP_METADATA_KEY]: consent },
        })

        if (createError) {
          if (isExistingAccountError(createError)) {
            // Non-enumerating response: direct user to login without revealing account existence or bypassing auth.
            return NextResponse.json({
              success: true,
              verificationRequired: false,
              redirect: '/login',
              message: 'Account created successfully. Please log in.',
            })
          }

          // SEC-17: the provider message can carry database internals (table names,
          // constraint text). Keep it in the server-side log and return the classifier's
          // static copy, exactly as Flow A does. The classified response carries only our
          // own message and code, never the raw provider text.
          after(() => logSystemError({
            severity: 'error',
            category: 'auth',
            operation: 'signup_create_user',
            message: createError.message || 'admin.createUser failed without a message',
            details: { flow: 'B', providerCode: createError.code ?? null },
          }))

          return apiClassifiedAuthError({
            cause: createError,
            context: 'signup',
            status: 400,
          })
        }

        const user = createData.user
        if (!user) {
          return NextResponse.json(
            { error: 'Failed to create user record.', code: 'SERVER_ERROR' },
            { status: 500 }
          )
        }

        // 2. Initialize public.users record and record referral attribution.
        //
        // Flow B is the branch where the operator has turned verification OFF, so
        // `admin.createUser({ email_confirm: true })` above already produced a
        // confirmed account. That IS the required registration milestone under this
        // configuration, so creating the profile (and with it the welcome email) here
        // is correct. Flow A's milestone is the verification click instead.
        await runWithSignupAttribution(attribution, () => ensureUserProfile(supabase, user, { name, consent }))
        // Best effort, after the row exists and after the response: the columns come
        // from a migration that may not be applied, and this must never fail a signup.
        // Runs on `supabase`, the service-role client that never signs anyone in.
        if (attribution) {
          const writeAttribution = () => persistSignupAttribution(supabase, user.id, attribution)
          try {
            after(writeAttribution)
          } catch {
            void writeAttribution()
          }
        }
        if (safeRefCode) {
          try {
            await createReferralAttribution(supabase, {
              referrerCodeOrId: safeRefCode,
              newUserId: user.id,
            })
          } catch (refErr) {
            log.warnException('auth.signup.referral_attribution_failed', refErr, { flow: 'B' })
          }
        }

        // 3. Generate genuine Supabase session via password login.
        //
        // SEC-07: on its own client, as in the login route. A successful signInWithPassword
        // stores the learner's session on the client it ran on, and supabase-js then sends that
        // access token (not the service key) on every later PostgREST call through it. Keeping
        // the sign-in off `supabase` means that client never holds a session, so the
        // public.users and referral writes above (and any added after this point) always run
        // as service_role.
        const authClient = createServiceRoleClient()
        const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
          email,
          password,
        })

        if (authError || !authData?.session) {
          return NextResponse.json({
            success: true,
            verificationRequired: false,
            user,
            redirect: '/login',
            message: 'Account created successfully. Please log in.',
          })
        }

        // 4. Attach HTTP-only session cookies
        // F-SEC-8 / B13-A: no `session` in the body for a browser caller. The cookies
        // below are the session; a native caller opts in via `x-client-type`.
        const response = NextResponse.json({
          success: true,
          verificationRequired: false,
          user: authData.user,
          ...sessionForClient(request, authData.session),
          redirect: '/dashboard',
        })

        setSessionCookies(response, authData.session)

        return response
      }
    } catch (err) {
      log.exception('auth.signup.failed', err)
      // Rethrown so the wrapper records the incident and returns the same envelope
      // this catch used to build by hand.
      throw err
    }
  }
)
