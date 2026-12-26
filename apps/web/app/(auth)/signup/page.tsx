import type { Metadata } from 'next'
import { AuthShell, AUTH_LEAD, AUTH_TITLE } from '@/components/marketing/site/auth-shell'
import { AuthHelpCard } from '@/components/auth/AuthHelpCard'
import { ReferralBadge } from '@/components/referral/ReferralBadge'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import { readUtmFromSearchParams } from '@/lib/attribution/signup-attribution'
import SignupForm from './SignupForm'

export const metadata: Metadata = { title: 'Create your account' }

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  const trimmed = raw?.trim()
  return trimmed ? trimmed : null
}

/**
 * Server-rendered shell for /signup: logo, heading and card render as HTML on the
 * first response, so there is no client-only loading state. Only the form itself
 * (validation, Turnstile, the Google consent gate) is a client component.
 */
export default async function SignupPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: SearchParams
} = {}) {
  const params = (await searchParams) ?? {}
  const refCode = firstParam(params.ref)
  // Sanitized here, on the server, so the client only ever receives a same-origin
  // path (or nothing) and never has to import the node-only intent module.
  const next = sanitizeNextPath(firstParam(params.next), '') || null

  // utm_* from this page's own URL: read from the request, no cookie involved.
  const utm = readUtmFromSearchParams(params)

  return (
    <AuthShell>
      <h1 className={AUTH_TITLE}>
        Create your free account
      </h1>
      <p className={AUTH_LEAD}>
        90 lessons. 9 modules. Always free.
      </p>

      {refCode && (
        <div className="mt-6">
          <ReferralBadge refCode={refCode} />
        </div>
      )}

      <div className="mt-7 space-y-5">
        <SignupForm refCode={refCode} next={next} utm={utm} />
      </div>

      <AuthHelpCard
        title="Having trouble creating your account?"
        description="If you run into an issue during registration, email us and we'll help you out."
      />
    </AuthShell>
  )
}
