'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Mail, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'
import { classifyAuthError } from '@/lib/auth/errors'
import { recordAuthTelemetry } from '@/lib/auth/telemetry'
import { TURNSTILE_FAILED_MESSAGE, TurnstileWidget, type TurnstileWidgetRef } from '@/components/auth/TurnstileWidget'
import { apiPost } from '@/lib/api/client'
import { BUTTON_PRIMARY, BUTTON_SMALL, FIELD } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

interface ResendVerificationCardProps {
  email?: string
  initialCooldown?: number
  onSuccess?: () => void
}

export function ResendVerificationCard({
  email,
  initialCooldown = 0,
  onSuccess,
}: ResendVerificationCardProps) {
  const [cooldown, setCooldown] = useState<number>(initialCooldown)
  const [loading, setLoading] = useState<boolean>(false)
  const [inputEmail, setInputEmail] = useState<string>('')
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string>('')
  const turnstileRef = useRef<TurnstileWidgetRef>(null)

  // Stable identities so the widget's render effect does not tear down and re-issue a
  // challenge on every parent re-render (the cooldown timer re-renders once a second).
  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token)
    setStatusMessage((current) => (current?.text === TURNSTILE_FAILED_MESSAGE ? null : current))
  }, [])

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('')
  }, [])

  const handleTurnstileError = useCallback((code?: string) => {
    setTurnstileToken('')
    if (code !== 'script_load_error') setStatusMessage({ type: 'error', text: TURNSTILE_FAILED_MESSAGE })
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const handleResend = async () => {
    const targetEmail = (email || inputEmail || '').trim()
    if (!targetEmail) {
      setStatusMessage({ type: 'error', text: 'Please enter your email address.' })
      return
    }

    if (cooldown > 0 || loading) return

    if (!turnstileToken) {
      setStatusMessage({ type: 'error', text: 'Please complete the security check before requesting another email.' })
      return
    }

    setLoading(true)
    setStatusMessage(null)

    try {
      const result = await apiPost<{
        success?: boolean
        message?: string
        error?: string
        code?: string
        resetInMs?: number
      }>('/api/auth/resend-verification', { email: targetEmail, turnstileToken })

      // The token is single-use, so it is spent either way. Clear it and re-issue a
      // fresh challenge so a retry never replays a token Cloudflare has already seen.
      setTurnstileToken('')
      turnstileRef.current?.reset()

      if (result.ok && result.data.success) {
        setStatusMessage({ type: 'success', text: result.data.message || 'Verification email sent successfully!' })
        setCooldown(60)
        onSuccess?.()
      } else {
        const status = result.ok ? 200 : result.error.status
        const code = result.ok ? result.data.code : result.error.code
        const errorText = result.ok
          ? result.data.error || 'Failed to send verification email.'
          : result.error.message || 'Failed to send verification email.'
        const resetInMs = result.ok
          ? result.data.resetInMs
          : (result.error.extra?.resetInMs as number | undefined)
        const isRateLimited = status === 429 || code === 'AUTH_RATE_LIMITED'
        const classified = isRateLimited
          ? {
              code: 'AUTH_RATE_LIMITED' as const,
              message: errorText,
              retryable: true,
              isNetworkError: false,
              requiresAction: 'wait' as const,
            }
          : classifyAuthError(errorText, 'resend_verification')

        // Expected rate limit (429) is a normal security cooldown, not an unexpected system defect
        if (!isRateLimited && classified.code !== 'AUTH_RATE_LIMITED') {
          recordAuthTelemetry(classified, 'resend_verification')
        }

        setStatusMessage({ type: 'error', text: classified.message })
        if (resetInMs) {
          setCooldown(Math.ceil(resetInMs / 1000))
        } else if (isRateLimited) {
          setCooldown(60)
        }
      }
    } catch (err) {
      console.error('[ResendVerificationCard] Network error:', err)
      setTurnstileToken('')
      turnstileRef.current?.reset()
      const classified = classifyAuthError(err, 'resend_verification')
      recordAuthTelemetry(classified, 'resend_verification')
      setStatusMessage({ type: 'error', text: classified.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="my-4 w-full rounded-[1.25rem] bg-surface-muted p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 items-center justify-center pt-0.5 text-brand max-sm:hidden">
          <Mail className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-[1rem] font-bold text-foreground">Didn&apos;t receive a verification email?</h4>
          <p className="mt-1 text-[0.875rem] text-ink-muted">
            Check your spam or junk folder, or request another link below.
          </p>

          {!email && (
            <div className="mt-3">
              <label htmlFor="resend-email-input" className="sr-only">
                Email address
              </label>
              <input
                id="resend-email-input"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={inputEmail}
                onChange={(e) => setInputEmail(e.target.value)}
                disabled={loading || cooldown > 0}
                className={FIELD}
              />
            </div>
          )}

          {statusMessage && (
            <div
              className={`mt-3 p-3 rounded-[0.875rem] text-[0.875rem] flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-surface text-primary border border-primary/25'
                  : 'bg-destructive/10 text-destructive border border-destructive/20'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="mt-3">
            <TurnstileWidget
              ref={turnstileRef}
              onSuccess={handleTurnstileSuccess}
              onExpire={handleTurnstileExpire}
              onError={handleTurnstileError}
            />
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || loading}
              className={cn(BUTTON_PRIMARY, BUTTON_SMALL, 'whitespace-normal disabled:cursor-not-allowed disabled:opacity-50')}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending verification email…</span>
                </>
              ) : cooldown > 0 ? (
                <span>Resend available in {cooldown}s</span>
              ) : (
                <>
                  <Mail className="w-3.5 h-3.5" />
                  <span>Resend verification email</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
