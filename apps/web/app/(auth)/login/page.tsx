import { BRAND } from '@/lib/brand'
import { AuthShell } from '@/components/marketing/site/auth-shell'
import { AuthHelpCard } from '@/components/auth/AuthHelpCard'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import LoginForm from './LoginForm'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  const trimmed = raw?.trim()
  return trimmed ? trimmed : null
}

/** Real product facts shown beside the form; keep them true to the curriculum. */
const HIGHLIGHTS = [
  { title: 'Your streak and XP are saved', body: 'Pick up the lesson you left, with your progress exactly where it was.' },
  { title: '90 lessons, one career ladder', body: 'Climb from Associate PM Trainee towards Chief Product Officer.' },
  { title: 'Proof employers can check', body: 'Capstones and certificates with a public verification link.' },
] as const

/**
 * Server-rendered shell for /login: form, heading and brand panel render as HTML on the
 * first response, so there is no client-only loading state. Only the form itself is a
 * client component.
 */
export default async function LoginPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: SearchParams
} = {}) {
  const params = (await searchParams) ?? {}
  // Sanitized here, on the server, so the client only ever receives a same-origin
  // path (or nothing) and never has to import the node-only intent module.
  const next = sanitizeNextPath(firstParam(params.next), '') || null

  return (
    <AuthShell eyebrow="Welcome back" heading="Pick up right where you left off." cards={HIGHLIGHTS}>
      <h1 className="font-display text-[clamp(2rem,3.2vw,2.5rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance">
        Log in to {BRAND.fullName}
      </h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        Continue your learning path and keep your streak going.
      </p>

      <div className="mt-8 space-y-5">
        <LoginForm
          next={next}
          errorParam={firstParam(params.error)}
          verified={firstParam(params.verified) === 'true'}
          resetSuccess={firstParam(params.reset) === 'success'}
        />
      </div>

      <AuthHelpCard
        title="Having trouble signing in?"
        description="Facing an authentication or login issue? Email us and we'll help you out."
      />
    </AuthShell>
  )
}
