'use client'

import { useState, useTransition, useRef, useCallback } from 'react'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
// zod/mini: same validation core and messages as full zod, a fraction of the client
// bundle. Checks run in the listed order, so the first message per field is unchanged.
import * as z from 'zod/mini'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { classifyAuthError, type ClassifiedAuthError, resolveApiAuthError } from '@/lib/auth/errors'
import { AuthErrorNotice } from '@/components/auth/AuthErrorNotice'
import { recordAuthTelemetry } from '@/lib/auth/telemetry'
import { trackReferralSignupCompleted } from '@/lib/analytics'
import { TURNSTILE_FAILED_MESSAGE, TurnstileWidget, type TurnstileWidgetRef } from '@/components/auth/TurnstileWidget'
import { MINIMUM_SIGNUP_AGE } from '@/lib/legal/consent'
import { LegalConsentFields } from '@/components/auth/LegalConsentFields'
import { GoogleButton } from '@/components/auth/GoogleButton'
import { buildGoogleStartHref, isGoogleAuthEnabled } from '@/lib/auth/google-auth'
import { MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE, } from '@/lib/auth/password-policy'
import { apiPost } from '@/lib/api/client'
import { useIsMounted } from '@/hooks/use-is-mounted'
import { cn } from '@/lib/utils'
import { BUTTON_PRIMARY, FIELD, FIELD_LABEL, LINK_TEXT } from '@/components/marketing/styles'
import type { SignupAttribution } from '@/lib/attribution/signup-attribution'

/** Field look on the sign-in pages: 52px tall. */
const INPUT = cn(FIELD, 'h-[3.25rem] md:text-base')
const ERROR_TEXT = 'mt-1.5 text-[0.8125rem] font-medium text-destructive'

// Build-time inlined flag, so this is constant for the life of the bundle.
const GOOGLE_AUTH_ENABLED = isGoogleAuthEnabled()

const signupSchema = z.object({
  name: z.string().check(
    z.minLength(1, 'Full name is required.'),
    z.minLength(2, 'Name must be at least 2 characters.'),
    z.maxLength(80, 'Name must be less than 80 characters.'),
    z.trim(),
  ),
  email: z.string().check(
    z.minLength(1, 'Email is required.'),
    z.regex(z.regexes.email, 'Please enter a valid email address.'),
    z.trim(),
    z.toLowerCase(),
  ),
  password: z.string().check(
    z.minLength(1, 'Password is required.'),
    z.minLength(MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE),
  ),
  // Mirrors the server schema in app/api/auth/signup/route.ts. The client copy is
  // for the inline error; the server's is the one that actually blocks the account.
  acceptedTerms: z.literal(true, {
    error: 'Please accept the Terms of Service and Privacy Policy to continue.',
  }),
  confirmedMinimumAge: z.literal(true, {
    error: `Please confirm you are at least ${MINIMUM_SIGNUP_AGE} years old to continue.`,
  }),
})

type SignupFormValues = z.infer<typeof signupSchema>

export interface SignupFormProps {
  /** Referral code from `?ref=`, forwarded to the signup API and the Google intent. */
  refCode?: string | null
  /**
   * Where to land after signup. Already passed through `sanitizeNextPath` by the
   * server page, so it is a same-origin path or null.
   */
  next?: string | null
  /** utm_* from the page URL, already sanitized by the server page. */
  utm?: SignupAttribution | null
}

/**
 * The interactive half of /signup. The page around it is a server component; this is
 * the only client boundary (form state, Turnstile).
 */
export default function SignupForm({ refCode = null, next = null, utm = null }: SignupFormProps = {}) {
  const router = useRouter()

  const [authError, setAuthError] = useState<ClassifiedAuthError | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string>('')
  const [showPassword, setShowPassword] = useState(false)
  const [turnstileError, setTurnstileError] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileWidgetRef>(null)
  const isMounted = useIsMounted()
  const [isPending, startTransition] = useTransition()

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      // Unchecked by default and never pre-filled: a pre-ticked consent box is not
      // consent, and the zod literal below makes an unticked box a hard block.
      acceptedTerms: false as unknown as true,
      confirmedMinimumAge: false as unknown as true,
    },
  })

  const resetTurnstile = () => {
    turnstileRef.current?.reset()
    setTurnstileToken('')
  }

  const handleSignup = (values: SignupFormValues) => {
    setAuthError(null)

    if (!turnstileToken) {
      setTurnstileError('Please complete the security check above before submitting.')
      return
    }
    setTurnstileError(null)

    startTransition(async () => {
      try {
        const result = await apiPost<{
          success?: boolean
          error?: string
          code?: string
          redirect?: string
        }>('/api/auth/signup', {
          ...values,
          refCode,
          turnstileToken,
          // Optional. The server sanitizes again; a bad value never blocks signup.
          attribution: utm ?? undefined,
        })

        if (!result.ok) {
          resetTurnstile()
          if (
            result.error.status === 403 &&
            (result.error.code === 'SIGNUPS_DISABLED' ||
              result.error.message.toLowerCase().includes('registrations are currently closed'))
          ) {
            setAuthError({
              code: 'AUTH_UNKNOWN_ERROR',
              message: result.error.message || 'New learner registrations are currently closed. Please check back later.',
              retryable: false,
              isNetworkError: false,
            })
            return
          }
          const classified = resolveApiAuthError(
            { error: result.error.message, code: result.error.code },
            'signup',
            'Registration failed'
          )
          setAuthError(classified)
          recordAuthTelemetry(classified, 'signup')
          return
        }

        const json = result.data
        if (!json.success) {
          resetTurnstile()
          if (json.code === 'SIGNUPS_DISABLED' || json.error?.toLowerCase().includes('registrations are currently closed')) {
            setAuthError({
              code: 'AUTH_UNKNOWN_ERROR',
              message: json.error || 'New learner registrations are currently closed. Please check back later.',
              retryable: false,
              isNetworkError: false,
            })
            return
          }
          const classified = resolveApiAuthError(json, 'signup', 'Registration failed')
          setAuthError(classified)
          recordAuthTelemetry(classified, 'signup')
          return
        }

        if (refCode) trackReferralSignupCompleted()

        // The API answers `/login` when no session could be attached (an existing
        // account, or the post-create sign-in failed). Keep `next` on that hop so the
        // learner still lands on the lesson they came for after logging in.
        const apiRedirect = json.redirect || '/dashboard'
        const destination = apiRedirect === '/login' ? loginHref : next ?? apiRedirect
        router.push(destination)
        router.refresh()
      } catch (err) {
        resetTurnstile()
        console.error('[signup] Error registering:', err)
        const classified = classifyAuthError(err, 'signup')
        setAuthError(classified)
        recordAuthTelemetry(classified, 'signup')
      }
    })
  }

  // Stable identities. The widget's render effect depends on these props, so a new
  // function on every parent render would tear the widget down and re-render it,
  // and because a fresh widget solves and calls back with a NEW token, that cycle
  // never settles. Only the setters are referenced, and React guarantees those are
  // stable, so there is no stale closure to worry about. They are listed as deps only
  // so the React Compiler can verify the memoization; listing them changes nothing.
  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token)
    setTurnstileError(null)
  }, [setTurnstileToken, setTurnstileError])

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('')
    setTurnstileError('Security verification expired. Please complete the check again.')
  }, [setTurnstileToken, setTurnstileError])

  const handleTurnstileError = useCallback((code?: string) => {
    setTurnstileToken('')
    // The widget shows its own message when its script is blocked.
    if (code !== 'script_load_error') setTurnstileError(TURNSTILE_FAILED_MESSAGE)
  }, [setTurnstileToken, setTurnstileError])

  const onFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    handleSubmit(handleSignup)(e)
  }

  const isLoading = isPending

  // No consent is sent: a new Google account confirms the Terms and its age on
  // /signup/complete-consent, and the proxy keeps it there until it does.
  const googleHref = buildGoogleStartHref({ ref: refCode, next, attribution: utm })

  return (
    <>
      {authError && (
        <AuthErrorNotice error={authError}>
          {(authError.code === 'AUTH_USER_ALREADY_EXISTS' || authError.requiresAction === 'login') && (
            <Link
              href={loginHref}
              className={cn(LINK_TEXT, 'inline-flex min-h-11 w-fit items-center font-bold')}
            >
              Go to log in
            </Link>
          )}
        </AuthErrorNotice>
      )}

      {GOOGLE_AUTH_ENABLED && (
        <>
          <div className="space-y-2.5">
            <GoogleButton href={googleHref} disabled={isLoading} />
            <p className="text-center text-[0.8125rem] leading-relaxed text-ink-muted">
              You&apos;ll confirm our Terms and age on the next step.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[0.8125rem] text-ink-muted">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            <span>or sign up with email</span>
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>
        </>
      )}

      <form onSubmit={onFormSubmit} method="post" className="space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name" className={FIELD_LABEL}>
            Full name
          </label>
          <Input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            disabled={isLoading}
            error={!!errors.name}
            aria-describedby={errors.name ? 'name-error' : undefined}
            placeholder="Jane Doe"
            className={INPUT}
            {...register('name')}
          />
          {errors.name && (
            <p id="name-error" className={ERROR_TEXT} role="alert">
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="signup-email" className={FIELD_LABEL}>
            Email
          </label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            disabled={isLoading}
            error={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            placeholder="jane@example.com"
            className={INPUT}
            {...register('email')}
          />
          {errors.email && (
            <p id="email-error" className={ERROR_TEXT} role="alert">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="signup-password" className={FIELD_LABEL}>
            Password
          </label>
          <div className="relative">
            <Input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isLoading}
              error={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              className={cn(INPUT, 'pr-12')}
              {...register('password')}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowPassword((v) => !v)}
              disabled={isLoading}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              aria-controls="signup-password"
              className="absolute right-1 top-1/2 size-11 -translate-y-1/2 text-ink-muted hover:text-foreground"
            >
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          {errors.password && (
            <p id="password-error" className={ERROR_TEXT} role="alert">
              {errors.password.message}
            </p>
          )}
        </div>

        <LegalConsentFields
          termsInputProps={register('acceptedTerms')}
          ageInputProps={register('confirmedMinimumAge')}
          termsError={errors.acceptedTerms?.message}
          ageError={errors.confirmedMinimumAge?.message}
          disabled={isLoading}
        />

        <div>
          <TurnstileWidget
            ref={turnstileRef}
            onSuccess={handleTurnstileSuccess}
            onExpire={handleTurnstileExpire}
            onError={handleTurnstileError}
          />
          {turnstileError && (
            <p className="mt-1.5 text-center text-[0.8125rem] font-medium text-destructive" role="alert">
              {turnstileError}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isPending}
          disabled={isLoading || !isMounted}
          className={cn(
            BUTTON_PRIMARY,
            'w-full',
            !isMounted && 'disabled:opacity-100',
          )}
        >
          {isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="text-[0.875rem] text-ink-muted">
        Already have an account?{' '}
        <Link href={loginHref} className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
          Log in
        </Link>
      </p>
    </>
  )
}
