import { describe, it, expect, vi, beforeEach } from 'vitest'
import { submitOnboarding, checkUsernameAvailability, OnboardingData } from '@/app/onboarding/actions'
import { proxy } from '@/proxy'
import { NextRequest } from 'next/server'
import { SettingsService } from '@/lib/settings/system-settings-service'

// Helper to create mock JWTs for tests
function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = Buffer.from('mock_signature').toString('base64url')
  return `${header}.${body}.${signature}`
}

const mockCookieStore = new Map<string, { value: string; [key: string]: unknown }>()

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => mockCookieStore.get(name),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      mockCookieStore.set(name, { value, ...options })
    },
    delete: (name: string) => {
      mockCookieStore.delete(name)
    },
  })),
  headers: vi.fn(async () => new Headers({ 'x-real-ip': '198.51.100.9' })),
}))

const mockGetUser = vi.fn(async (token?: string) => {
  if (!token) return { data: { user: null }, error: new Error('No token') }
  try {
    const parts = token.split('.')
    if (parts.length === 3) {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
      return {
        data: {
          user: {
            id: payload.sub || 'usr_123',
            email: payload.email || 'alex@example.com',
            user_metadata: payload.user_metadata || {},
            app_metadata: payload.app_metadata || {},
          },
        },
        error: null,
      }
    }
  } catch {}
  return {
    data: {
      user: {
        id: 'usr_123',
        email: 'alex@example.com',
        user_metadata: { onboarding_complete: true },
      },
    },
    error: null,
  }
})
const mockRefreshSession = vi.fn()
const mockUpdateUserById = vi.fn()
const mockDbUpdate = vi.fn()

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
      refreshSession: mockRefreshSession,
      admin: {
        updateUserById: mockUpdateUserById,
      },
    },
    from: vi.fn(() => ({
      update: mockDbUpdate.mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    })),
  })),
}))

vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: vi.fn(() => ({
    from: vi.fn(() => ({
      update: mockDbUpdate.mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    })),
    auth: {
      admin: {
        updateUserById: mockUpdateUserById,
      },
    },
  })),
  createAuthenticatedServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}))

describe('submitOnboarding Server Action & Session Refresh', () => {
  const validOnboardingData: OnboardingData = {
    name: 'Alex Rivera',
    username: 'alex_pm',
    avatar_url: 'https://mock.supabase.co/storage/v1/object/public/avatars/usr_123/avatar.png',
    bio: 'Aspiring PM',
    career_role: 'beginner',
    goal: 'become_pm',
    topics: ['discovery', 'strategy'],
    learning_preference: 'mix',
    linkedin_url: 'https://linkedin.com/in/alex',
    website_url: 'https://alex.me',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockCookieStore.clear()
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co'
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role-key'
  })

  it('Test 1 — Start Learning Flow: saves onboarding, refreshes session, sets cookies with onboarding_complete: true and allows access to /academy', async () => {
    const initialAccessToken = createMockJwt({
      sub: 'usr_123',
      email: 'alex@example.com',
      user_metadata: { onboarding_complete: false },
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    const initialRefreshToken = 'mock-refresh-token-1'

    mockCookieStore.set('sb-access-token', { value: initialAccessToken })
    mockCookieStore.set('sb-refresh-token', { value: initialRefreshToken })

    const refreshedAccessToken = createMockJwt({
      sub: 'usr_123',
      email: 'alex@example.com',
      app_metadata: {
        onboarding_complete: true,
      },
      user_metadata: {
        full_name: 'Alex Rivera',
        username: 'alex_pm',
        onboarding_complete: true,
      },
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    const refreshedRefreshToken = 'mock-refreshed-refresh-token'

    mockUpdateUserById.mockResolvedValue({ error: null })
    mockRefreshSession.mockResolvedValue({
      data: {
        session: {
          access_token: refreshedAccessToken,
          refresh_token: refreshedRefreshToken,
          expires_in: 3600,
        },
        user: { id: 'usr_123' },
      },
      error: null,
    })

    const result = await submitOnboarding(validOnboardingData)
    expect(result).toMatchObject({ success: true })

    // Verify DB update was called
    expect(mockDbUpdate).toHaveBeenCalled()

    // Verify admin.updateUserById set onboarding_complete: true
    expect(mockUpdateUserById).toHaveBeenCalledWith(
      'usr_123',
      expect.objectContaining({
        user_metadata: expect.objectContaining({
          onboarding_complete: true,
          full_name: 'Alex Rivera',
          username: 'alex_pm',
        }),
      })
    )

    // Verify refreshed cookies are persisted in cookieStore
    const newAccessCookie = mockCookieStore.get('sb-access-token')
    const newRefreshCookie = mockCookieStore.get('sb-refresh-token')

    expect(newAccessCookie?.value).toBe(refreshedAccessToken)
    expect(newAccessCookie?.httpOnly).toBe(true)
    expect(newAccessCookie?.sameSite).toBe('lax')
    expect(newRefreshCookie?.value).toBe(refreshedRefreshToken)
    expect(newRefreshCookie?.httpOnly).toBe(true)

    // Verify proxy allows access to /academy without redirecting to /onboarding
    vi.spyOn(SettingsService, 'getProductSettings').mockResolvedValue({
      siteName: 'Prodily',
      siteDescription: 'Product Management Academy',
      contactEmail: 'support@prodily.app',
      maintenanceMode: false,
      allowSignups: true,
      requireEmailVerification: false,
      sessionTimeoutMinutes: 10080,
    })

    const academyReq = new NextRequest('https://prodily.app/academy', {
      headers: {
        cookie: `sb-access-token=${newAccessCookie?.value}`,
      },
    })
    const academyRes = await proxy(academyReq)
    expect(academyRes.status).toBe(200)
    expect(academyRes.headers.get('location')).toBeNull()
  })

  it('Test 2 — Explore Prodily Flow: newly issued cookie allows direct access to /dashboard', async () => {
    const refreshedAccessToken = createMockJwt({
      sub: 'usr_456',
      email: 'learner@example.com',
      app_metadata: { onboarding_complete: true },
      user_metadata: { onboarding_complete: true },
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    mockCookieStore.set('sb-access-token', { value: refreshedAccessToken })

    vi.spyOn(SettingsService, 'getProductSettings').mockResolvedValue({
      siteName: 'Prodily',
      siteDescription: 'Product Management Academy',
      contactEmail: 'support@prodily.app',
      maintenanceMode: false,
      allowSignups: true,
      requireEmailVerification: false,
      sessionTimeoutMinutes: 10080,
    })

    const dashboardReq = new NextRequest('https://prodily.app/dashboard', {
      headers: {
        cookie: `sb-access-token=${refreshedAccessToken}`,
      },
    })
    const dashboardRes = await proxy(dashboardReq)
    expect(dashboardRes.status).toBe(200)
    expect(dashboardRes.headers.get('location')).toBeNull()
  })

  it('Test 3 — Expired Access Token: falls back to refresh token rather than failing with unauthorized', async () => {
    mockCookieStore.set('sb-access-token', { value: 'expired-access-token' })
    mockCookieStore.set('sb-refresh-token', { value: 'valid-refresh-token' })

    // getUser fails on expired token
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new Error('JWT expired') as unknown as import('@supabase/supabase-js').AuthError,
    })

    // refreshSession succeeds
    const refreshedAccessToken = createMockJwt({
      sub: 'usr_recovered',
      email: 'recovered@example.com',
      app_metadata: { onboarding_complete: true },
      user_metadata: { onboarding_complete: true },
      exp: Math.floor(Date.now() / 1000) + 3600,
    })

    mockRefreshSession.mockResolvedValue({
      data: {
        session: {
          access_token: refreshedAccessToken,
          refresh_token: 'new-refresh-token',
          expires_in: 3600,
          user: { id: 'usr_recovered', email: 'recovered@example.com' },
        },
      },
      error: null,
    })

    mockUpdateUserById.mockResolvedValue({ error: null })

    const result = await submitOnboarding(validOnboardingData)
    expect(result).toMatchObject({ success: true })
    expect(mockUpdateUserById).toHaveBeenCalledWith('usr_recovered', expect.anything())
    expect(mockCookieStore.get('sb-access-token')?.value).toBe(refreshedAccessToken)
  })

  it('Test 4 — Invalid Session: rejects when neither token is valid', async () => {
    // No tokens in cookies
    const resultNoTokens = await submitOnboarding(validOnboardingData)
    expect(resultNoTokens).toEqual({ error: 'Unauthorized: No active session' })

    // Invalid access and refresh tokens
    mockCookieStore.set('sb-access-token', { value: 'invalid-access' })
    mockCookieStore.set('sb-refresh-token', { value: 'invalid-refresh' })

    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Invalid token') as unknown as import('@supabase/supabase-js').AuthError })
    mockRefreshSession.mockResolvedValue({ data: { session: null }, error: new Error('Invalid refresh token') as unknown as import('@supabase/supabase-js').AuthError })

    const resultInvalid = await submitOnboarding(validOnboardingData)
    expect(resultInvalid).toEqual({ error: 'Unauthorized: Invalid session' })
  })

  // Phase 4 (Collapse the Entrance): goal + experience are the required onboarding contract.
  // Identity fields (username, name, avatar, bio, socials) are deferred and must not block.
  describe('Phase 4 — collapsed onboarding contract', () => {
    beforeEach(() => {
      mockCookieStore.set('sb-access-token', { value: 'valid-token' })
      mockGetUser.mockResolvedValue({
        data: {
          user: {
            id: 'usr_123',
            email: 'alex@example.com',
            user_metadata: { onboarding_complete: false },
            app_metadata: {},
          },
        },
        error: null,
      })
      mockUpdateUserById.mockResolvedValue({ error: null })
    })

    it('rejects a missing goal (a required field)', async () => {
      const result = await submitOnboarding({ goal: '', career_role: 'beginner' })
      expect(result).toEqual({ error: 'Please choose your primary learning goal.' })
      expect(mockDbUpdate).not.toHaveBeenCalled()
    })

    it('rejects a missing experience level (a required field)', async () => {
      const result = await submitOnboarding({ goal: 'become_pm', career_role: '' })
      expect(result).toEqual({ error: 'Please choose your experience level.' })
      expect(mockDbUpdate).not.toHaveBeenCalled()
    })

    it('completes with ONLY goal + experience and does not write deferred identity fields', async () => {
      const result = await submitOnboarding({ goal: 'become_pm', career_role: 'beginner' })
      expect(result).toMatchObject({ success: true })

      // The DB update carries the required fields and the completion flag...
      const updatePayload = mockDbUpdate.mock.calls[0][0]
      expect(updatePayload).toMatchObject({
        goal: 'become_pm',
        career_role: 'beginner',
        onboarding_completed: true,
      })
      // ...and does NOT touch the deferred identity columns (they stay NULL / collected later).
      expect(updatePayload).not.toHaveProperty('username')
      expect(updatePayload).not.toHaveProperty('name')
      expect(updatePayload).not.toHaveProperty('avatar_url')
      expect(updatePayload).not.toHaveProperty('bio')
      expect(updatePayload).not.toHaveProperty('linkedin_url')
      expect(updatePayload).not.toHaveProperty('github_url')
      expect(updatePayload).not.toHaveProperty('website_url')
    })

    it('saves a known "How did you hear" answer separately and ignores an unknown one', async () => {
      const base = { goal: 'become_pm', career_role: 'beginner' }
      expect(await submitOnboarding({ ...base, heard_from: 'youtube' })).toMatchObject({ success: true })
      expect(mockDbUpdate.mock.calls.map((call) => call[0])).toContainEqual({ signup_heard_from: 'youtube' })

      mockDbUpdate.mockClear()
      expect(await submitOnboarding({ ...base, heard_from: 'tiktok' })).toMatchObject({ success: true })
      expect(mockDbUpdate).toHaveBeenCalledTimes(1)
    })

    it('still validates a deferred field when a value IS supplied (malformed username)', async () => {
      const result = await submitOnboarding({
        goal: 'become_pm',
        career_role: 'beginner',
        username: 'a', // too short — rejected rather than silently persisted
      })
      expect(result).toEqual({
        error: 'Username must be between 3 and 30 characters.',
      })
      expect(mockDbUpdate).not.toHaveBeenCalled()
    })

    it('persists a deferred field when supplied and well-formed (backward compatibility)', async () => {
      const result = await submitOnboarding({
        goal: 'become_pm',
        career_role: 'beginner',
        username: 'alex_pm',
        name: 'Alex Rivera',
      })
      expect(result).toMatchObject({ success: true })
      const updatePayload = mockDbUpdate.mock.calls[0][0]
      expect(updatePayload).toMatchObject({
        goal: 'become_pm',
        career_role: 'beginner',
        username: 'alex_pm',
        name: 'Alex Rivera',
        onboarding_completed: true,
      })
    })

    it('does not overwrite an existing display name with a blank value', async () => {
      const result = await submitOnboarding({
        goal: 'become_pm',
        career_role: 'beginner',
        name: '   ', // blank — treated as "not supplied", never written
      })
      expect(result).toMatchObject({ success: true })
      const updatePayload = mockDbUpdate.mock.calls[0][0]
      expect(updatePayload).not.toHaveProperty('name')
    })
    describe('M2: server-side schema and identity lock', () => {
      it('rejects a goal that is not a configured option', async () => {
        const result = await submitOnboarding({ goal: 'definitely_not_a_goal', career_role: 'beginner' })
        expect(result).toEqual({ error: 'Please choose your primary learning goal.' })
        expect(mockDbUpdate).not.toHaveBeenCalled()
      })

      it('rejects a non-slug option id and an unknown learning preference', async () => {
        expect(await submitOnboarding({ goal: '<script>', career_role: 'beginner' })).toHaveProperty('error')
        expect(
          await submitOnboarding({ goal: 'become_pm', career_role: 'beginner', learning_preference: 'telepathy' })
        ).toHaveProperty('error')
        expect(mockDbUpdate).not.toHaveBeenCalled()
      })

      it('rejects too many topics and an unknown topic', async () => {
        const many = Array.from({ length: 21 }, (_, i) => 'topic_' + i)
        expect(await submitOnboarding({ goal: 'become_pm', career_role: 'beginner', topics: many })).toHaveProperty('error')
        expect(
          await submitOnboarding({ goal: 'become_pm', career_role: 'beginner', topics: ['discovery', 'astrology'] })
        ).toHaveProperty('error')
        expect(mockDbUpdate).not.toHaveBeenCalled()
      })

      it('applies validateWritableUrl to the profile links', async () => {
        for (const field of ['linkedin_url', 'github_url', 'website_url'] as const) {
          const result = await submitOnboarding({ goal: 'become_pm', career_role: 'beginner', [field]: 'javascript:alert(1)' })
          expect(result, field).toHaveProperty('error')
        }
        expect(await submitOnboarding({ goal: 'become_pm', career_role: 'beginner', bio: 'x'.repeat(501) })).toHaveProperty('error')
        expect(mockDbUpdate).not.toHaveBeenCalled()
      })

      it('ignores identity fields once onboarding is complete', async () => {
        const { createServiceRoleClient } = await import('@/lib/supabase')
        const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })
        const lockedClient = {
          from: vi.fn(() => ({
            update,
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { onboarding_completed: true, username: 'old_handle' }, error: null }),
              }),
            }),
          })),
          auth: { admin: { updateUserById: mockUpdateUserById } },
        }
        vi.mocked(createServiceRoleClient).mockReturnValueOnce(lockedClient as unknown as ReturnType<typeof createServiceRoleClient>)

        const result = await submitOnboarding({
          goal: 'become_pm',
          career_role: 'beginner',
          username: 'new_handle',
          name: 'New Name',
          bio: 'rewritten',
          linkedin_url: 'https://linkedin.com/in/new',
        })

        expect(result).toMatchObject({ success: true })
        const payload = update.mock.calls[0][0]
        expect(payload).toMatchObject({ goal: 'become_pm', career_role: 'beginner' })
        for (const key of ['username', 'name', 'bio', 'linkedin_url', 'avatar_url', 'website_url']) {
          expect(payload, key).not.toHaveProperty(key)
        }
      })
    })
  })
})

describe('checkUsernameAvailability IP limit (M2)', () => {
  it('refuses after 30 checks a minute from one IP', async () => {
    let last: Awaited<ReturnType<typeof checkUsernameAvailability>> | null = null
    for (let i = 0; i < 31; i++) last = await checkUsernameAvailability('handle_' + i)
    expect(last).toEqual({ available: false, error: 'Too many username checks. Please wait a minute and try again.' })
  })
})
