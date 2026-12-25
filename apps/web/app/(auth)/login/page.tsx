import type { Metadata } from 'next'
import { AuthShell, AUTH_LEAD, AUTH_TITLE } from '@/components/marketing/site/auth-shell'
import { AuthHelpCard } from '@/components/auth/AuthHelpCard'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import LoginForm from './LoginForm'

export const metadata: Metadata = { title: 'Log in' }

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  const trimmed = raw?.trim()
  return trimmed ? trimmed : null
}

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
    <AuthShell card="ladder">
      <h1 className={AUTH_TITLE}>
        Welcome back
      </h1>
      <p className={AUTH_LEAD}>
        Pick up right where you left off.
      </p>

      <div className="mt-7 space-y-5">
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
