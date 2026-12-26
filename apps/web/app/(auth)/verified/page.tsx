import type { Metadata } from 'next'
import Link from 'next/link'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import { AuthShell, AUTH_LEAD, AUTH_TITLE } from '@/components/marketing/site/auth-shell'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Email confirmed' }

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
    <AuthShell>
      <h1 className={AUTH_TITLE}>
        Your email is confirmed
      </h1>
      <p className={AUTH_LEAD}>
        You are ready to start learning.
      </p>
      <Link href={onboardingHref} className={cn(BUTTON_PRIMARY, 'mt-7 w-full')}>
        Set up your path
      </Link>
    </AuthShell>
  )
}
