import Link from 'next/link'
import { CheckCircle2, ArrowRight } from 'lucide-react'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import { AuthShell } from '@/components/marketing/site/auth-shell'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * Where "Set up your path" goes. A sanitized `?next=` (the lesson the learner was reading
 * before signing up) is carried into onboarding so it can send them back there (S2).
 */
function verifiedOnboardingHref(rawNext: string | string[] | undefined): string {
  const raw = Array.isArray(rawNext) ? rawNext[0] : rawNext
  const next = sanitizeNextPath(raw?.trim(), '')
  return next ? `/onboarding?next=${encodeURIComponent(next)}` : '/onboarding'
}

export default async function VerifiedPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: SearchParams
} = {}) {
  const params = (await searchParams) ?? {}
  const onboardingHref = verifiedOnboardingHref(params.next)

  return (
    <AuthShell eyebrow="Free, permanently" heading="A clear path into product management.">
      <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <CheckCircle2 className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-6 font-display text-[clamp(2rem,3.2vw,2.5rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance">
        Email Verified!
      </h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        Your email address has been successfully verified. You are ready to start learning.
      </p>
      <Link href={onboardingHref} className={cn(BUTTON_PRIMARY, 'mt-8 h-14 w-full bg-primary text-primary-foreground hover:bg-primary/90')}>
        Set up your path
        <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      </Link>
    </AuthShell>
  )
}
