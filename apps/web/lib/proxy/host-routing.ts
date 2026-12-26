import { NextResponse, type NextRequest } from 'next/server'

import {
  appUrl,
  HOST_SPLIT_ENABLED,
  isAppHost,
  isMarketingHost,
  marketingUrl,
  pathOwner,
  SHARED_HINT_COOKIE_DOMAIN,
  type HostOptions,
} from '@/lib/hosts'
import { HANDOFF_COOKIE_PATH, HANDOFF_MAX_AGE_SECONDS, handoffCookieName, sealHandoff } from '@/lib/auth/session-handoff'
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, SIGNED_IN_HINT_COOKIE } from '@/lib/auth/session-cookies'

/**
 * Sends each page to the address it belongs on (lib/hosts.ts pathOwner):
 *
 *   prodily.app/<app page>        -> dashboard.prodily.app/<same page>
 *     with a session: carried over once through /api/auth/handoff, and the old
 *     host-only cookies on prodily.app are cleared on the same response
 *   dashboard.prodily.app/        -> dashboard.prodily.app/dashboard
 *   dashboard.prodily.app/<main>  -> prodily.app/<same page>
 *
 * Shared paths (APIs, assets, robots, manifest, maintenance) are never moved.
 * Returns null when nothing should change: the split is off, the host is neither of
 * ours (localhost, a preview), or the page is already on its address.
 */
export async function routeByHost(request: NextRequest, options?: HostOptions): Promise<NextResponse | null> {
  if (!(options?.split ?? HOST_SPLIT_ENABLED)) return null

  const host = request.headers.get('host')
  const { pathname, search } = request.nextUrl
  const owner = pathOwner(pathname)
  if (owner === 'shared') return null

  if (isMarketingHost(host) && owner === 'app') {
    const destination = `${pathname}${search}`
    const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value
    if (refreshToken) {
      try {
        const nonce = crypto.randomUUID()
        const sealed = await sealHandoff(refreshToken, destination, nonce)
        const response = NextResponse.redirect(appUrl(`/api/auth/handoff?h=${encodeURIComponent(sealed)}`, options), 307)
        // The session now lives on the dashboard address; drop the host-only copies here.
        for (const name of [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, SIGNED_IN_HINT_COOKIE]) {
          response.cookies.set(name, '', { path: '/', maxAge: 0 })
        }
        response.cookies.set(handoffCookieName(nonce), '1', {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          domain: SHARED_HINT_COOKIE_DOMAIN,
          path: HANDOFF_COOKIE_PATH,
          maxAge: HANDOFF_MAX_AGE_SECONDS,
        })
        response.headers.set('Referrer-Policy', 'no-referrer')
        response.headers.set('Cache-Control', 'no-store')
        return response
      } catch {
        // No key to seal with: fall through to a plain move (the learner signs in once).
      }
    }
    return NextResponse.redirect(appUrl(destination, options), 308)
  }

  if (isAppHost(host) && owner === 'marketing') {
    if (pathname === '/') return NextResponse.redirect(new URL(`/dashboard${search}`, request.url), 307)
    return NextResponse.redirect(marketingUrl(`${pathname}${search}`), 308)
  }

  return null
}
