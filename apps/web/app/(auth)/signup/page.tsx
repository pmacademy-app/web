import { AuthShell } from '@/components/marketing/site/auth-shell'
import { AuthHelpCard } from '@/components/auth/AuthHelpCard'
import { ReferralBadge } from '@/components/referral/ReferralBadge'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import { readUtmFromSearchParams } from '@/lib/attribution/signup-attribution'
import SignupForm from './SignupForm'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  const trimmed = raw?.trim()
  return trimmed ? trimmed : null
}

/** What a learner gets, in the cards on the picture. Each one is true of the product. */
const HIGHLIGHTS = [
  { title: 'Read, recall, apply, retain', body: 'Short lessons, quizzes that explain every answer, and reviews that come back in time.' },
  { title: 'Nine capstones you keep', body: 'Each module ends in a document you write and can publish.' },
  { title: 'One link to share', body: 'A public portfolio, with no login to view.' },
] as const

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
    <AuthShell eyebrow="Free, permanently" heading="A clear path into product management." cards={HIGHLIGHTS}>
      <h1 className="font-display text-[clamp(2rem,3.2vw,2.5rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance">
        Create Your Free Account
      </h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        90 lessons. 9 modules. Always free.
      </p>

      {refCode && (
        <div className="mt-6">
          <ReferralBadge refCode={refCode} />
        </div>
      )}

      <div className="mt-8 space-y-5">
        <SignupForm refCode={refCode} next={next} utm={utm} />
      </div>

      <AuthHelpCard
        title="Having trouble creating your account?"
        description="If you run into an issue during registration, email us and we'll help you out."
      />
    </AuthShell>
  )
}
