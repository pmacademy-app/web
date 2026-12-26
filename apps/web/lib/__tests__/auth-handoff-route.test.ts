/**
 * /api/auth/handoff: lands a prodily.app session on dashboard.prodily.app
 * (lib/auth/session-handoff.ts). Only the Supabase client is faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, type NextResponse } from 'next/server'

const refreshState = vi.hoisted(() => ({
  calls: [] as string[],
  result: { data: { session: null, user: null }, error: null } as unknown,
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getClaims: vi.fn(async () => ({ data: null, error: new Error('none') })),
      getUser: vi.fn(async () => ({ data: { user: null }, error: new Error('none') })),
      refreshSession: vi.fn(async ({ refresh_token }: { refresh_token: string }) => {
        refreshState.calls.push(refresh_token)
        return refreshState.result
      }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
    }),
    rpc: async () => ({ data: true, error: null }),
  }),
}))

import { sealHandoff } from '../auth/session-handoff'
import { GET as handoff } from '../../app/api/auth/handoff/route'

const ORIGIN = 'https://dashboard.prodily.app'

const NONCE = 'this-browser'

function call(sealed?: string, cookie: string | null = NONCE) {
  const url = new URL('/api/auth/handoff', ORIGIN)
  if (sealed !== undefined) url.searchParams.set('h', sealed)
  return handoff(new NextRequest(url, { headers: { host: 'dashboard.prodily.app', ...(cookie ? { cookie: `prodily_handoff_${cookie}=1` } : {}) } }), { params: Promise.resolve({}) } as never)
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key')
  vi.stubEnv('SESSION_HANDOFF_SECRET', 'test-handoff-secret')
  refreshState.calls = []
  refreshState.result = { data: { session: null, user: null }, error: null }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('GET /api/auth/handoff', () => {
  it('exchanges a valid handoff for a fresh session and lands on the destination', async () => {
    refreshState.result = {
      data: { session: { access_token: 'new-at', refresh_token: 'new-rt', expires_in: 3600 }, user: { id: 'u1' } },
      error: null,
    }
    const res = (await call(await sealHandoff('old-rt', '/progress/metrics', NONCE))) as NextResponse

    expect(refreshState.calls).toEqual(['old-rt'])
    expect(res.status).toBeGreaterThanOrEqual(300)
    expect(res.status).toBeLessThan(400)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/progress/metrics`)
    expect(res.cookies.get('sb-access-token')?.value).toBe('new-at')
    expect(res.cookies.get('sb-refresh-token')?.value).toBe('new-rt')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('sends a missing, tampered or expired handoff to sign in, keeping the destination', async () => {
    for (const sealed of [undefined, 'garbage', await sealHandoff('old-rt', '/review', NONCE, Date.now() - 120_000)]) {
      const res = (await call(sealed)) as NextResponse
      const location = new URL(res.headers.get('location')!)
      expect(location.origin + location.pathname).toBe(`${ORIGIN}/login`)
      expect(res.cookies.get('sb-access-token')).toBeUndefined()
    }
    expect(refreshState.calls).toEqual([])
  })

  it('does not sign in a browser the handoff was not made for', async () => {
    refreshState.result = {
      data: { session: { access_token: 'a', refresh_token: 'r', expires_in: 3600 }, user: { id: 'u1' } },
      error: null,
    }
    for (const cookie of [null, 'another-browser']) {
      const res = (await call(await sealHandoff('their-rt', '/dashboard', NONCE), cookie)) as NextResponse
      expect(new URL(res.headers.get('location')!).pathname).toBe('/login')
      expect(res.cookies.get('sb-access-token')).toBeUndefined()
    }
    expect(refreshState.calls).toEqual([])
  })

  it('sends a refresh failure (token already used) to sign in', async () => {
    refreshState.result = { data: { session: null, user: null }, error: { status: 400, message: 'Invalid Refresh Token' } }
    const res = (await call(await sealHandoff('used-rt', '/dashboard', NONCE))) as NextResponse
    const location = new URL(res.headers.get('location')!)
    expect(location.pathname).toBe('/login')
    expect(location.searchParams.get('next')).toBe('/dashboard')
  })

  it('never redirects off-site, whatever the sealed destination says', async () => {
    refreshState.result = {
      data: { session: { access_token: 'a', refresh_token: 'r', expires_in: 3600 }, user: { id: 'u1' } },
      error: null,
    }
    const res = (await call(await sealHandoff('rt', '//evil.example/steal', NONCE))) as NextResponse
    expect(res.headers.get('location')).toBe(`${ORIGIN}/dashboard`)
  })
})
