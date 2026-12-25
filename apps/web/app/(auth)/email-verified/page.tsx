'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, XCircle, ArrowRight, MailCheck } from 'lucide-react'
import { AuthShell } from '@/components/marketing/site/auth-shell'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

const TITLE =
  'mt-6 font-display text-[clamp(2rem,3.2vw,2.5rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance'
const LEAD = 'mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty'
const CTA = cn(BUTTON_PRIMARY, 'mt-8 h-14 w-full bg-primary text-primary-foreground hover:bg-primary/90')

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
          'flex size-14 items-center justify-center rounded-full',
          isError ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
        )}
      >
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h1 className={TITLE}>{isError ? 'Link Expired or Invalid' : isPending ? 'One More Confirmation' : 'Email Address Updated!'}</h1>
      <p className={LEAD}>
        {isError
          ? 'This email confirmation link is no longer valid, as it may have expired or already been used. If you have not opened the links in both inboxes, request the change again. Settings shows the address that is active now.'
          : isPending
            ? 'This link is confirmed, but your email has not changed yet. Open the link we sent to your other inbox (current or new address) to finish.'
            : 'Your new email address has been confirmed and is now active on your account.'}
      </p>
      <Link href="/settings?tab=security" className={CTA}>
        {isError ? 'Request the Change Again' : 'Go to Security Settings'}
        <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      </Link>
    </>
  )
}

export default function EmailVerifiedPage() {
  return (
    <AuthShell eyebrow="Welcome back" heading="Pick up right where you left off.">
      <Suspense fallback={<h1 className={cn(TITLE, 'mt-0')}>Confirming your email…</h1>}>
        <EmailVerifiedContent />
      </Suspense>
    </AuthShell>
  )
}
