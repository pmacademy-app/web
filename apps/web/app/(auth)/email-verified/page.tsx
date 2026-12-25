'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, XCircle, MailCheck } from 'lucide-react'
import { AuthShell, AUTH_LEAD, AUTH_TITLE } from '@/components/marketing/site/auth-shell'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

const CTA = cn(BUTTON_PRIMARY, 'mt-7 w-full')

/**
 * Dedicated landing page for the Change Email confirmation link
 * (Settings → Security → Change Email → /api/auth/callback → here).
 * Mirrors the existing /verified (signup) page's structure and styling.
 */
function EmailVerifiedContent() {
  const searchParams = useSearchParams()
  const status = searchParams.get('status')
  const isError = status === 'error'
  const isPending = status === 'pending'
  const Icon = isError ? XCircle : isPending ? MailCheck : CheckCircle2

  return (
    <>
      <span
        className={cn(
          'mb-5 flex size-14 items-center justify-center rounded-full',
          isError ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
        )}
      >
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h1 className={AUTH_TITLE}>{isError ? 'Link Expired or Invalid' : isPending ? 'One More Confirmation' : 'Email Address Updated!'}</h1>
      <p className={AUTH_LEAD}>
        {isError
          ? 'This email confirmation link is no longer valid, as it may have expired or already been used. If you have not opened the links in both inboxes, request the change again. Settings shows the address that is active now.'
          : isPending
            ? 'This link is confirmed, but your email has not changed yet. Open the link we sent to your other inbox (current or new address) to finish.'
            : 'Your new email address has been confirmed and is now active on your account.'}
      </p>
      <Link href="/settings?tab=security" className={CTA}>
        {isError ? 'Request the Change Again' : 'Go to Security Settings'}
      </Link>
    </>
  )
}

export default function EmailVerifiedPage() {
  return (
    <AuthShell card="ladder">
      <Suspense fallback={<h1 className={AUTH_TITLE}>Confirming your email…</h1>}>
        <EmailVerifiedContent />
      </Suspense>
    </AuthShell>
  )
}
