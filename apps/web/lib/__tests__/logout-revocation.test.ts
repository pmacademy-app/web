/**
 * L4: POST /api/auth/logout revokes the session at the provider (it used to call signOut on
 * a session-less client, which revoked nothing) and still clears the cookies on failure.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  adminSignOut: vi.fn(),
}))

vi.mock('@supabase/supabase-js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@supabase/supabase-js')>()
  return { ...actual, createClient: () => ({ auth: { refreshSession: h.refreshSession, signOut: h.signOut } }) }
})

vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: () => ({ auth: { admin: { signOut: h.adminSignOut } } }),
}))

import { POST } from '../../app/api/auth/logout/route'
import { POST as signOut } from '../../app/api/auth/session/route'

type RouteResponse = Response & { cookies: { get(name: string): { value: string } | undefined } }

function logout(headers: Record<string, string>) {
  return POST(
    new NextRequest('https://prodily.app/api/auth/logout', {
      method: 'POST',
      headers: { origin: 'https://prodily.app', ...headers },
    }),
    { params: Promise.resolve({}) }
  ) as Promise<RouteResponse>
}

describe('POST /api/auth/logout revocation (L4)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://mock.supabase.co')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon')
    h.refreshSession.mockResolvedValue({ data: { session: { access_token: 'fresh' } }, error: null })
    h.signOut.mockResolvedValue({ error: null })
    h.adminSignOut.mockResolvedValue({ data: null, error: null })
  })

  it('revokes the refresh-token family with the local scope, then clears cookies', async () => {
    const res = await logout({ cookie: 'sb-access-token=at; sb-refresh-token=rt' })
    expect(h.refreshSession).toHaveBeenCalledWith({ refresh_token: 'rt' })
    expect(h.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect((await res.json()).revocation).toBe('revoked')
    expect(res.cookies.get('sb-access-token')?.value).toBe('')
    expect(res.cookies.get('sb-refresh-token')?.value).toBe('')
  })

  it('a Bearer-only caller has its access token session revoked through the Admin API', async () => {
    const res = await logout({ authorization: 'Bearer native-at' })
    expect(h.adminSignOut).toHaveBeenCalledWith('native-at', 'local')
    expect((await res.json()).revocation).toBe('revoked')
  })

  it('a provider failure still clears the cookies', async () => {
    h.refreshSession.mockRejectedValue(new Error('network'))
    const res = await logout({ cookie: 'sb-refresh-token=rt' })
    expect(res.status).toBe(200)
    expect((await res.json()).revocation).toBe('failed')
    expect(res.cookies.get('sb-refresh-token')?.value).toBe('')
  })
})

// supabase-js answers a network failure with an `error`, not a throw. Both sign-out routes used
// to report that as "revoked" while the refresh token stayed valid.
describe.each([
  ['POST /api/auth/logout', POST],
  ['POST /api/auth/session', signOut],
])('%s says whether the session really ended', (_name, route) => {
  const unreachable = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError', status: 0 })
  const rejected = Object.assign(new Error('Invalid Refresh Token'), { name: 'AuthApiError', status: 400 })

  async function outcome() {
    const res = (await route(
      new NextRequest('https://prodily.app/api/auth/session', {
        method: 'POST',
        headers: { origin: 'https://prodily.app', cookie: 'sb-refresh-token=rt' },
      }),
      { params: Promise.resolve({}) }
    )) as RouteResponse
    // Whatever the provider answers, this browser is signed out.
    expect(res.status).toBe(200)
    expect(res.cookies.get('sb-refresh-token')?.value).toBe('')
    return (await res.json()).revocation
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://mock.supabase.co')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon')
    h.refreshSession.mockResolvedValue({ data: { session: { access_token: 'fresh' } }, error: null })
    h.signOut.mockResolvedValue({ error: null })
  })

  it('revoked when the provider ended it', async () => {
    expect(await outcome()).toBe('revoked')
    expect(h.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('revoked when the provider says the token was already dead', async () => {
    h.refreshSession.mockResolvedValue({ data: { session: null }, error: rejected })
    expect(await outcome()).toBe('revoked')
  })

  it('failed when the provider could not be reached', async () => {
    h.refreshSession.mockResolvedValue({ data: { session: null }, error: unreachable })
    expect(await outcome()).toBe('failed')
  })

  it('failed when the sign-out itself was not accepted', async () => {
    h.signOut.mockResolvedValue({ error: unreachable })
    expect(await outcome()).toBe('failed')
  })
})
