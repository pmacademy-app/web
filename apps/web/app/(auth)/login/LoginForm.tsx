'use client'

import { useState, useTransition } from 'react'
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
import { AuthErrorNotice } from '@/components/auth/AuthErrorNotice'
import { AuthSuccessNotice } from '@/components/auth/AuthSuccessNotice'
import { classifyAuthError, type ClassifiedAuthError, resolveApiAuthError } from '@/lib/auth/errors'
import { recordAuthTelemetry } from '@/lib/auth/telemetry'
import { GoogleButton } from '@/components/auth/GoogleButton'
import { ResendVerificationCard } from '@/components/auth/ResendVerificationCard'
import { buildGoogleStartHref, isGoogleAuthEnabled } from '@/lib/auth/google-auth'
import { apiPost } from '@/lib/api/client'
import { useIsMounted } from '@/hooks/use-is-mounted'
import { cn } from '@/lib/utils'
import { BUTTON_PRIMARY, FIELD, FIELD_LABEL, LINK_TEXT } from '@/components/marketing/styles'

/** Field look on the sign-in pages: 52px tall. */
const INPUT = cn(FIELD, 'h-[3.25rem] md:text-base')
const ERROR_TEXT = 'mt-1.5 text-[0.8125rem] font-medium text-destructive'

// Build-time inlined flag, so this is constant for the life of the bundle.
const GOOGLE_AUTH_ENABLED = isGoogleAuthEnabled()

const loginSchema = z.object({
  email: z.string().check(
    z.minLength(1, 'Email is required.'),
    z.regex(z.regexes.email, 'Please enter a valid email address.'),
    z.trim(),
    z.toLowerCase(),
  ),
  password: z.string().check(
    z.minLength(1, 'Password is required.'),
    z.minLength(6, 'Password must be at least 6 characters.'),
  ),
})

type LoginFormValues = z.infer<typeof loginSchema>

const nonRetryable = (code: ClassifiedAuthError['code'], message: string): ClassifiedAuthError => ({
  code,
  message,
  retryable: false,
  isNetworkError: false,
})

/**
 * Plain-language copy for the `?error=` codes the auth callback and the Google start
 * route redirect here with. Unknown codes show nothing rather than a vague failure.
 */
const LOGIN_ERROR_PARAMS: Record<string, ClassifiedAuthError> = {
  auth_failed: {
    code: 'AUTH_INVALID_CREDENTIALS',
    message: 'Authentication failed. Please try again.',
    retryable: true,
    isNetworkError: false,
  },
  verification_failed: nonRetryable(
    'AUTH_UNKNOWN_ERROR',
    'That verification link has expired or was already used. Log in below, or request a new link.'
  ),
  // app/(app)/layout.tsx and proxy.ts redirect here when verification is required and
  // the session's email is unconfirmed. The resend card renders below this notice.
  email_not_confirmed: nonRetryable(
    'AUTH_EMAIL_NOT_CONFIRMED',
    'Please confirm your email first. Check your inbox for the link, or resend it below.'
  ),
  oauth_cancelled: nonRetryable(
    'AUTH_UNKNOWN_ERROR',
    'Google sign-in was cancelled. You can try again or log in with your email.'
  ),
  oauth_failed: {
    code: 'AUTH_PROVIDER_UNAVAILABLE',
    message: 'We could not sign you in with Google. Please try again.',
    retryable: true,
    isNetworkError: false,
  },
  oauth_rate_limited: {
    code: 'AUTH_RATE_LIMITED',
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    retryable: true,
    isNetworkError: false,
  },
  oauth_unavailable: nonRetryable(
    'AUTH_PROVIDER_UNAVAILABLE',
    'Google sign-in is not available right now. Please log in with your email instead.'
  ),
  signups_closed: nonRetryable(
    'AUTH_UNKNOWN_ERROR',
    'New learner registrations are currently closed. Please check back later.'
  ),
  signup_limited: nonRetryable(
    'AUTH_RATE_LIMITED',
    'We are getting a lot of new signups right now. Please try again in an hour.'
  ),
  oauth_admin_blocked: nonRetryable(
    'AUTH_UNKNOWN_ERROR',
    'Admin accounts must sign in with email and password.'
  ),
  consent_declined: nonRetryable(
    'AUTH_UNKNOWN_ERROR',
    'You need to accept the Terms and confirm your age to continue. You have been signed out.'
  ),
}

function authErrorFromParam(param: string | null): ClassifiedAuthError | null {
  if (!param || !Object.prototype.hasOwnProperty.call(LOGIN_ERROR_PARAMS, param)) return null
  return { ...LOGIN_ERROR_PARAMS[param] }
}

export interface LoginFormProps {
  /**
   * Where to land after login. Already passed through `sanitizeNextPath` by the
   * server page, so it is a same-origin path or null.
   */
  next: string | null
  /** Raw `?error=` code; only known codes render copy. */
  errorParam: string | null
  /** `?verified=true` from the email-link callback. */
  verified: boolean
  /** `?reset=success` after a password reset. */
  resetSuccess: boolean
}

/**
 * The interactive half of /login. The page around it is a server component; this is
 * the only client boundary.
 */
export default function LoginForm({ next, errorParam, verified, resetSuccess }: LoginFormProps) {
  const router = useRouter()

  const [authError, setAuthError] = useState<ClassifiedAuthError | null>(() =>
    authErrorFromParam(errorParam)
  )
  const isMounted = useIsMounted()
  const [isPending, startTransition] = useTransition()
  const [showPassword, setShowPassword] = useState(false)

  const signupHref = next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const handleEmailLogin = (values: LoginFormValues) => {
    setAuthError(null)

    startTransition(async () => {
      try {
        const result = await apiPost<{
          success?: boolean
          error?: string
          code?: string
          errorId?: string
          redirect?: string
        }>('/api/auth/login', values)

        if (!result.ok) {
          const classified = resolveApiAuthError(
            { error: result.error.message, code: result.error.code, errorId: result.error.errorId },
            'login',
            'Authentication failed'
          )
          setAuthError(classified)
          recordAuthTelemetry(classified, 'login')
          return
        }

        const json = result.data
        if (!json.success) {
          const classified = resolveApiAuthError(json, 'login', 'Authentication failed')
          setAuthError(classified)
          recordAuthTelemetry(classified, 'login')
          return
        }

        router.push(next ?? (json.redirect || '/dashboard'))
        router.refresh()
      } catch (err) {
        console.error('[login] Error logging in:', err)
        const classified = classifyAuthError(err, 'login')
        setAuthError(classified)
        recordAuthTelemetry(classified, 'login')
      }
    })
  }

  const isLoading = isPending

  return (
    <>
      {verified && (
        <AuthSuccessNotice>Your email address has been verified successfully! Please log in to continue.</AuthSuccessNotice>
      )}

      {resetSuccess && (
        <AuthSuccessNotice>Your password has been updated. Log in with your new password.</AuthSuccessNotice>
      )}

      {/* Sent here by a link that needs an account (a footer link, the dashboard). */}
      {next && !authError && !verified && !resetSuccess && (
        <p className="rounded-[0.875rem] bg-surface-muted p-4 text-[0.9375rem] leading-snug text-foreground">
          That page is for learners. Log in to open it, or create a free account below.
        </p>
      )}

      {authError && <AuthErrorNotice error={authError} />}

      {/* The notice says "resend it below"; this is the "below". */}
      {authError?.code === 'AUTH_EMAIL_NOT_CONFIRMED' && <ResendVerificationCard />}

      {GOOGLE_AUTH_ENABLED && (
        <>
          <div className="space-y-2.5">
            <GoogleButton href={buildGoogleStartHref({ next })} />
            <p className="text-center text-[0.8125rem] leading-relaxed text-ink-muted">
              New here? You&apos;ll confirm our Terms and age on the next step.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[0.8125rem] text-ink-muted">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            <span>or log in with email</span>
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit(handleEmailLogin)} method="post" className="space-y-5" noValidate>
        <div>
          <label htmlFor="login-email" className={FIELD_LABEL}>
            Email
          </label>
          <Input
            id="login-email"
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
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="login-password" className={FIELD_LABEL}>
              Password
            </label>
            <Link
              href="/reset-password"
              className={cn(LINK_TEXT, 'mb-1.5 inline-flex min-h-11 items-center text-[0.875rem] font-normal')}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={isLoading}
              error={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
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
              aria-controls="login-password"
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
          {isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>

      <p className="text-[0.875rem] text-ink-muted">
        New to Prodily?{' '}
        <Link href={signupHref} className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
          Create a free account
        </Link>
      </p>
    </>
  )
}
