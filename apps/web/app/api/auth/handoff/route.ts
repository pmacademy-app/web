import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

import { withRoute } from '@/lib/api/with-route'
import { sanitizeNextPath } from '@/lib/auth/oauth-intent'
import { isDefiniteRefreshFailure } from '@/lib/auth/refresh-failure'
import { HANDOFF_COOKIE, openHandoff } from '@/lib/auth/session-handoff'
import { setSessionCookies } from '@/lib/auth/session-cookies'
import { log } from '@/lib/monitoring/log'
import { getClientIpBucket } from '@/lib/security/client-ip'

export const runtime = 'nodejs'

/**
 * GET /api/auth/handoff?h=<sealed>
 *
 * Lands a learner's prodily.app session on dashboard.prodily.app (see
 * lib/auth/session-handoff.ts). The sealed value carries the old refresh token and
 * where to go; it is exchanged here for a fresh session on this address, which also
 * retires the old refresh token. Any failure sends the learner to sign in with their
 * destination kept, never to an error page.
 */
export const GET = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'auth.handoff',
    domain: 'auth',
    summary: 'Unhandled exception in /api/auth/handoff',
    rateLimit: [
      {
        key: ({ request }) => `auth_handoff_${getClientIpBucket(request)}`,
        limit: 30,
        windowMs: 10 * 60 * 1000,
      },
    ],
  },
  async ({ request }) => {
    const url = new URL(request.url)
    const sealed = url.searchParams.get('h') || ''
    const payload = sealed ? await openHandoff(sealed) : null
    const next = sanitizeNextPath(payload?.next, '/dashboard')

    const toLogin = () => {
      const target = new URL('/login', url.origin)
      target.searchParams.set('next', next)
      return noReferrer(NextResponse.redirect(target))
    }

    if (!payload) {
      log.warn('auth.handoff.invalid', { hadValue: Boolean(sealed) })
      return toLogin()
    }

    // Another browser's link would sign this visitor in to someone else's account.
    if (request.cookies.get(HANDOFF_COOKIE)?.value !== payload.nonce) {
      log.warn('auth.handoff.other_browser')
      return toLogin()
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !supabaseAnonKey) return toLogin()

    const supabase = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } })
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: payload.rt })

    if (error || !data.session) {
      log.warn('auth.handoff.refresh_failed', {
        definite: error ? isDefiniteRefreshFailure(error) : true,
      })
      return toLogin()
    }

    const response = NextResponse.redirect(new URL(next, url.origin))
    setSessionCookies(response, data.session)
    return noReferrer(response)
  }
)

function noReferrer(response: NextResponse): NextResponse {
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('Cache-Control', 'no-store')
  return response
}
