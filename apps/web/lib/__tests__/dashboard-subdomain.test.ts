import { describe, it, expect, beforeAll } from 'vitest'
import { NextRequest } from 'next/server'

import {
  appHref,
  appOrigin,
  appUrl,
  HOST_SPLIT_ENABLED,
  hintCookieDomain,
  isAppHost,
  isMarketingHost,
  marketingHref,
  pathOwner,
  trustedOrigins,
} from '@/lib/hosts'
import { openHandoff, sealHandoff } from '@/lib/auth/session-handoff'
import { routeByHost } from '@/lib/proxy/host-routing'
import { isAllowedApiOrigin } from '@/lib/security/origin-check'
import fs from 'node:fs'
import path from 'node:path'

beforeAll(() => {
  process.env.SESSION_HANDOFF_SECRET = 'test-handoff-secret'
})

const SPLIT = { split: true }

describe('the switch', () => {
  it('is on: the learner app lives on dashboard.prodily.app (switch-over 2026-11-29)', () => {
    expect(HOST_SPLIT_ENABLED).toBe(true)
    expect(appOrigin()).toBe('https://dashboard.prodily.app')
  })

  it('keeps every link on the single address when switched off (the rollback)', () => {
    const OFF = { split: false }
    expect(appOrigin(OFF)).toBe('https://prodily.app')
    expect(appUrl('/dashboard', OFF)).toBe('https://prodily.app/dashboard')
    expect(appHref('/signup', OFF)).toBe('/signup')
    expect(marketingHref('/', OFF)).toBe('/')
    expect(hintCookieDomain(OFF)).toBeUndefined()
  })

  it('points app links at the dashboard address once on', () => {
    expect(appOrigin(SPLIT)).toBe('https://dashboard.prodily.app')
    expect(appUrl('/settings?tab=notifications', SPLIT)).toBe('https://dashboard.prodily.app/settings?tab=notifications')
    expect(appHref('/signup?next=/academy', SPLIT)).toBe('https://dashboard.prodily.app/signup?next=/academy')
    expect(marketingHref('/terms', SPLIT)).toBe('https://prodily.app/terms')
  })
})

describe('which address a page belongs on', () => {
  it.each([
    ['/dashboard', 'app'],
    ['/academy/foundations/what-is-product-management', 'app'],
    ['/settings', 'app'],
    ['/onboarding', 'app'],
    ['/login', 'app'],
    ['/signup/complete-consent', 'app'],
    ['/', 'marketing'],
    ['/lessons/lesson-001', 'marketing'],
    ['/p/ada', 'marketing'],
    ['/verify/PMA-1', 'marketing'],
    ['/terms', 'marketing'],
    ['/api/health', 'shared'],
    ['/maintenance', 'shared'],
    ['/robots.txt', 'shared'],
    ['/dashboardish', 'shared'],
  ])('%s is %s', (p, owner) => {
    expect(pathOwner(p)).toBe(owner)
  })

  it('recognises both hosts, ignoring port and case', () => {
    expect(isAppHost('Dashboard.Prodily.app:443')).toBe(true)
    expect(isMarketingHost('prodily.app')).toBe(true)
    expect(isMarketingHost('dashboard.prodily.app')).toBe(false)
    expect(isAppHost('localhost:3000')).toBe(false)
  })
})

describe('session handoff seal', () => {
  it('round-trips the refresh token and destination', async () => {
    const sealed = await sealHandoff('rt-123', '/progress/metrics', 'n')
    expect(sealed).not.toContain('rt-123')
    expect(await openHandoff(sealed)).toMatchObject({ rt: 'rt-123', next: '/progress/metrics' })
  })

  it('refuses a tampered or expired value', async () => {
    const sealed = await sealHandoff('rt-123', '/dashboard', 'n')
    const flipped = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'B' : 'A') + sealed.slice(-1)
    expect(await openHandoff(flipped)).toBeNull()
    expect(await openHandoff('not-a-real-value')).toBeNull()
    const old = await sealHandoff('rt-123', '/dashboard', 'n', Date.now() - 120_000)
    expect(await openHandoff(old)).toBeNull()
  })
})

function req(url: string, cookies: Record<string, string> = {}) {
  const u = new URL(url)
  const cookie = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
  return new NextRequest(url, { headers: { host: u.host, ...(cookie ? { cookie } : {}) } })
}

describe('routing by address (switch forced on)', () => {
  it('does nothing when the switch is off', async () => {
    expect(await routeByHost(req('https://prodily.app/dashboard'), { split: false })).toBeNull()
  })

  it('moves an app page on prodily.app to the dashboard, keeping the query', async () => {
    const res = await routeByHost(req('https://prodily.app/academy?tab=1'), SPLIT)
    expect(res?.status).toBe(308)
    expect(res?.headers.get('location')).toBe('https://dashboard.prodily.app/academy?tab=1')
  })

  it('carries a session over through the handoff and clears the old cookies', async () => {
    const res = await routeByHost(req('https://prodily.app/progress', { 'sb-refresh-token': 'rt-9', 'sb-access-token': 'at' }), SPLIT)
    expect(res?.status).toBe(307)
    const location = new URL(res!.headers.get('location')!)
    expect(location.origin + location.pathname).toBe('https://dashboard.prodily.app/api/auth/handoff')
    const opened = await openHandoff(location.searchParams.get('h')!)
    expect(opened).toMatchObject({ rt: 'rt-9', next: '/progress' })
    // The same browser must hold the matching value when it arrives.
    const tie = res!.cookies.get('prodily_handoff')
    expect(tie?.value).toBe(opened?.nonce)
    const cleared = res!.cookies.get('sb-refresh-token')
    expect(cleared?.value).toBe('')
    expect(fs.readFileSync(path.resolve(__dirname, '../proxy/host-routing.ts'), 'utf8')).toContain("response.cookies.set(name, '', { path: '/', maxAge: 0 })")
    expect(res!.headers.get('referrer-policy')).toBe('no-referrer')
  })

  it('sends the dashboard root to /dashboard and main-site pages back to prodily.app', async () => {
    const root = await routeByHost(req('https://dashboard.prodily.app/'), SPLIT)
    expect(root?.headers.get('location')).toBe('https://dashboard.prodily.app/dashboard')
    const terms = await routeByHost(req('https://dashboard.prodily.app/terms'), SPLIT)
    expect(terms?.status).toBe(308)
    expect(terms?.headers.get('location')).toBe('https://prodily.app/terms')
  })

  it('leaves pages already on their address, shared paths and other hosts alone', async () => {
    expect(await routeByHost(req('https://dashboard.prodily.app/dashboard'), SPLIT)).toBeNull()
    expect(await routeByHost(req('https://prodily.app/about'), SPLIT)).toBeNull()
    expect(await routeByHost(req('https://prodily.app/api/health'), SPLIT)).toBeNull()
    expect(await routeByHost(req('http://localhost:3000/dashboard'), SPLIT)).toBeNull()
  })
})

describe('security checks trust both addresses', () => {
  it('includes the dashboard address even before switch-over', () => {
    expect(trustedOrigins()).toEqual(['https://prodily.app', 'https://dashboard.prodily.app'])
  })

  it('accepts a cookie-bearing write from the other address and refuses strangers', () => {
    const make = (origin: string) =>
      new Request('https://prodily.app/api/notifications', {
        method: 'PATCH',
        headers: { origin, cookie: 'sb-access-token=x', 'sec-fetch-site': 'same-site', host: 'prodily.app' },
      })
    expect(isAllowedApiOrigin(make('https://dashboard.prodily.app'), '/api/notifications')).toBe(true)
    expect(isAllowedApiOrigin(make('https://evil.example'), '/api/notifications')).toBe(false)
  })
})

describe('wiring', () => {
  const root = path.resolve(__dirname, '../..')
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

  it('the proxy routes by address first and matches every page on the dashboard host', () => {
    const src = read('proxy.ts')
    expect(src).toContain('const hostMove = await routeByHost(request)')
    expect(src).toContain("has: [{ type: 'host', value: 'dashboard.prodily.app' }]")
  })

  it('the dashboard address is never indexed', () => {
    expect(read('next.config.ts')).toMatch(/value: 'dashboard\.prodily\.app' \}\],\s*headers: \[\{ key: 'X-Robots-Tag', value: 'noindex, nofollow' \}\]/)
  })

  it('auth email links and app emails are built from the app origin', () => {
    expect(read('app/api/auth/send-email-hook/route.ts')).toContain('const siteUrl = appOrigin()')
    expect(read('emails/components/EmailWrapper.tsx')).toContain('const appUrl = appOrigin()')
    expect(read('config/navigation.ts')).toContain("appHref('/login')")
  })
})
