'use client'

import { useState, useTransition, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
// zod/mini: same validation core and messages as full zod, a fraction of the client
// bundle. Checks run in the listed order, so the first message per field is unchanged.
import * as z from 'zod/mini'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArrowRight, Eye, EyeOff, CheckCircle2, KeyRound } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase'
import { AuthShell } from '@/components/marketing/site/auth-shell'
import { cn } from '@/lib/utils'
import { FIELD, LINK_TEXT } from '@/components/marketing/styles'
import { classifyAuthError, resolveApiAuthError } from '@/lib/auth/errors'
import { AuthErrorNotice } from '@/components/auth/AuthErrorNotice'
import { AuthSuccessNotice } from '@/components/auth/AuthSuccessNotice'
import { recordAuthTelemetry } from '@/lib/auth/telemetry'
import { useIsMounted } from '@/hooks/use-is-mounted'
import { updatePasswordAction } from './actions'
import {
  MIN_PASSWORD_LENGTH,
  PASSWORD_MIN_LENGTH_MESSAGE,
  PASSWORD_PLACEHOLDER,
  PASSWORD_MIN_LENGTH_HINT,
} from '@/lib/auth/password-policy'

/** Field and label looks for the sign-in pages: 52px tall, radius 14. */
const INPUT = cn(FIELD, 'h-[3.25rem] md:text-base')
const LABEL = 'mb-2 block text-[0.9375rem] font-semibold text-foreground'
const ERROR_TEXT = 'mt-1.5 text-[0.8125rem] font-medium text-destructive'
const SUBMIT =
  'h-14 w-full rounded-[0.875rem] bg-primary text-[1.0625rem] font-bold text-primary-foreground hover:bg-primary/90'
const TITLE =
  'font-display text-[clamp(2rem,3.2vw,2.5rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance'

const requestSchema = z.object({
  email: z.string().check(
    z.minLength(1, 'Email is required.'),
    z.regex(z.regexes.email, 'Please enter a valid email address.'),
    z.trim(),
    z.toLowerCase(),
  ),
})

const updateSchema = z
  .object({
    newPassword: z.string().check(
      z.minLength(1, 'New password is required.'),
      z.minLength(MIN_PASSWORD_LENGTH, PASSWORD_MIN_LENGTH_MESSAGE),
    ),
    confirmPassword: z.string().check(z.minLength(1, 'Please confirm your new password.')),
  })
  .check(
    z.refine((data) => data.newPassword === data.confirmPassword, {
      error: 'Passwords do not match.',
      path: ['confirmPassword'],
    }),
  )

type RequestFormValues = z.infer<typeof requestSchema>
type UpdateFormValues = z.infer<typeof updateSchema>

function ResetPasswordFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const mode = searchParams.get('mode')
  const errorParam = searchParams.get('error')
  const isUpdateMode = mode === 'update'

  const [message, setMessage] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === 'expired'
      ? 'Your password reset link is invalid or has expired. Please enter your email below to request a new link.'
      : null
  )
  const isMounted = useIsMounted()
  const [isPending, startTransition] = useTransition()
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  // B13-A removed an implicit-flow hash handler that used to live here. It read
  // `access_token`/`refresh_token` out of `window.location.hash`, called
  // `supabase.auth.setSession()`, and relied on `AuthStateListener` noticing the
  // resulting SIGNED_IN event and POSTing the session to the bridge so the cookies got
  // set, because the password update itself is server-side and reads those cookies.
  //
  // It was unreachable. This app sends recovery mail through its own Send Email Hook,
  // which builds a `token_hash` link to `/api/auth/callback` (see
  // `buildAuthCallbackUrl` in `app/api/auth/send-email-hook/route.ts`). The callback
  // calls `verifyOtp` server-side and sets the cookies on the redirect, so no token
  // ever reaches this page's URL. Keeping a `setSession()` call against a client with
  // `persistSession: false` would have been worse than removing it: it would silently
  // do nothing and leave the learner on a page that could not update their password.

  // Form for sending reset email
  const requestForm = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: '' },
  })

  // Form for setting new password
  const updateForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const handleResetRequest = (values: RequestFormValues) => {
    setErrorMsg(null)
    setMessage(null)

    startTransition(async () => {
      try {
        // The one legitimate remaining use of the browser client: requesting a reset
        // email is an anonymous provider call that needs no session at all.
        const supabase = createBrowserSupabaseClient()
        const origin = window.location.origin
        const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
          redirectTo: `${origin}/api/auth/callback?next=/reset-password%3Fmode%3Dupdate`,
        })

        if (error) {
          const classified = classifyAuthError(error, 'reset_password')
          setErrorMsg(classified.message)
          recordAuthTelemetry(classified, 'reset_password')
          return
        }

        setMessage('Password reset link sent! Check your inbox for the recovery email.')
        requestForm.reset()
      } catch (err) {
        console.error('[reset-password] Request error:', err)
        const classified = classifyAuthError(err, 'reset_password')
        setErrorMsg(classified.message)
        recordAuthTelemetry(classified, 'reset_password')
      }
    })
  }

  const handlePasswordUpdate = (values: UpdateFormValues) => {
    setErrorMsg(null)
    setMessage(null)

    startTransition(async () => {
      try {
        const result = await updatePasswordAction(values.newPassword)

        if (result.error) {
          // The action now returns the shared error contract, so read its stable code
          // instead of re-deriving one from the message.
          const classified = resolveApiAuthError(result, 'reset_password')
          setErrorMsg(classified.message)
          recordAuthTelemetry(classified, 'reset_password')
          return
        }

        setIsSuccess(true)
        setMessage('Your password has been updated successfully! Redirecting to login...')
        updateForm.reset()

        setTimeout(() => {
          router.push('/login?reset=success')
        }, 1500)
      } catch (err) {
        console.error('[reset-password] Update error:', err)
        const classified = classifyAuthError(err, 'reset_password')
        setErrorMsg(classified.message)
        recordAuthTelemetry(classified, 'reset_password')
      }
    })
  }

  const isLoading = isPending

  return (
    <div className="space-y-5">
      {errorMsg && (
        <AuthErrorNotice error={{ message: errorMsg }} />
      )}

      {message && (
        <AuthSuccessNotice>{message}</AuthSuccessNotice>
      )}

      {!isUpdateMode ? (
        <form onSubmit={requestForm.handleSubmit(handleResetRequest)} method="post" className="space-y-5" noValidate>
          <div>
            <label htmlFor="reset-email" className={LABEL}>
              Email Address
            </label>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              disabled={isLoading}
              error={!!requestForm.formState.errors.email}
              aria-describedby={requestForm.formState.errors.email ? 'email-error' : undefined}
              placeholder="jane@example.com"
              className={INPUT}
              {...requestForm.register('email')}
            />
            {requestForm.formState.errors.email && (
              <p id="email-error" className={ERROR_TEXT} role="alert">
                {requestForm.formState.errors.email.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            loading={isPending}
            disabled={isLoading}
            className={SUBMIT}
          >
            {isPending ? 'Sending Link...' : (<>Send Reset Link <ArrowRight aria-hidden="true" className="size-5" /></>)}
          </Button>
        </form>
      ) : (
        <form onSubmit={updateForm.handleSubmit(handlePasswordUpdate)} method="post" className="space-y-5" noValidate>
          <div>
            <label htmlFor="new-password" className={LABEL}>
              New Password
            </label>
            <div className="relative">
              <Input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={isLoading || isSuccess}
                error={!!updateForm.formState.errors.newPassword}
                aria-describedby={updateForm.formState.errors.newPassword ? 'password-error' : 'password-hint'}
                placeholder={PASSWORD_PLACEHOLDER}
                className={cn(INPUT, 'pr-12')}
                {...updateForm.register('newPassword')}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-[0.875rem] text-ink-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p id="password-hint" className="mt-1.5 text-[0.8125rem] text-ink-muted">
              {PASSWORD_MIN_LENGTH_HINT}
            </p>
            {updateForm.formState.errors.newPassword && (
              <p id="password-error" className={ERROR_TEXT} role="alert">
                {updateForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="confirm-password" className={LABEL}>
              Confirm New Password
            </label>
            <div className="relative">
              <Input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={isLoading || isSuccess}
                error={!!updateForm.formState.errors.confirmPassword}
                aria-describedby={updateForm.formState.errors.confirmPassword ? 'confirm-error' : undefined}
                placeholder="Re-enter your new password"
                className={cn(INPUT, 'pr-12')}
                {...updateForm.register('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-[0.875rem] text-ink-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {updateForm.formState.errors.confirmPassword && (
              <p id="confirm-error" className={ERROR_TEXT} role="alert">
                {updateForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            loading={isPending}
            disabled={isLoading || isSuccess || !isMounted}
            className={cn(SUBMIT, !isMounted && 'disabled:opacity-100')}
          >
            {isPending ? (
              'Updating Password...'
            ) : isSuccess ? (
              <>
                <CheckCircle2 className="size-5" /> Updated!
              </>
            ) : (
              <>
                <KeyRound className="size-5" /> Update Password
              </>
            )}
          </Button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-border pt-4">
        <Link href="/login" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
          ← Back to Log in
        </Link>
        <Link
          href={isUpdateMode ? '/reset-password' : '/reset-password?mode=update'}
          onClick={() => {
            setErrorMsg(null)
            setMessage(null)
          }}
          className="inline-flex min-h-11 items-center rounded-sm text-[0.875rem] text-ink-muted hover:text-foreground hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {isUpdateMode ? 'Need a new reset link?' : 'Have a recovery token?'}
        </Link>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <AuthShell eyebrow="Welcome back" heading="Pick up right where you left off.">
      <Suspense
        fallback={
          <h1 className={TITLE}>Loading Reset Page...</h1>
        }
      >
        <ResetPasswordHeader />
        <ResetPasswordFormContent />
      </Suspense>
    </AuthShell>
  )
}

function ResetPasswordHeader() {
  const searchParams = useSearchParams()
  const mode = searchParams.get('mode')
  const isUpdateMode = mode === 'update'

  return (
    <div className="mb-8">
      <h1 className={TITLE}>{isUpdateMode ? 'Set your new password' : 'Reset Your Password'}</h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        {isUpdateMode
          ? 'Enter your new password below to secure your account.'
          : "Enter your email and we'll send you a password reset link."}
      </p>
    </div>
  )
}
