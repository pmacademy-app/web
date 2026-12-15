import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => {
  const state = { updateResult: { error: null } as { error: unknown }, updates: [] as unknown[], profileAttr: [] as unknown[] }
  const client = () => ({
    auth: {
      admin: {
        createUser: vi.fn(async () => ({
          data: { user: { id: '11111111-1111-4111-8111-111111111111', email: 'a@b.co' } },
          error: null,
        })),
        updateUserById: vi.fn().mockResolvedValue({ data: {}, error: null }),
      },
      signInWithPassword: vi.fn(async () => ({ data: { session: null, user: null }, error: { message: 'x' } })),
    },
    from: () => ({
      update: (row: unknown) => {
        state.updates.push(row)
        return { eq: () => Promise.resolve(state.updateResult) }
      },
    }),
  })
  return { state, client, ensureUserProfile: vi.fn() }
})

vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.client() }))
vi.mock('@/lib/auth', () => ({ ensureUserProfile: h.ensureUserProfile, SIGNUP_CONSENT_APP_METADATA_KEY: 'signup_consent' }))
vi.mock('@/lib/referral/referral-service', () => ({
  createReferralAttribution: vi.fn(),
  isPlausibleReferralCode: () => false,
}))
vi.mock('@/lib/security/turnstile', () => ({
  verifyTurnstileToken: vi.fn().mockResolvedValue({ success: true }),
  evaluateSiteverifyBudget: vi.fn().mockResolvedValue({ success: true, remaining: 99, resetInMs: 1 }),
}))
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: { getState: vi.fn().mockResolvedValue({ dailyLimit: 100 }) },
}))
vi.mock('@/lib/rate-limit', () => ({
  evaluatePersistentRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 9, resetInMs: 1 }),
}))
vi.mock('@/lib/settings/system-settings-service', () => ({
  SettingsService: { getProductSettings: vi.fn().mockResolvedValue({ allowSignups: true, requireEmailVerification: false }) },
}))
vi.mock('@/lib/security/security-events', () => ({ recordSecurityEvent: vi.fn() }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn() }))
// `after` is only valid inside a request scope; run the callback immediately here.
vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>()
  return { ...actual, after: (fn: () => unknown) => void fn() }
})

import { POST } from '@/app/api/auth/signup/route'

const base = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'correct-horse-battery-1A',
  turnstileToken: 'tok',
  acceptedTerms: true,
  confirmedMinimumAge: true,
}

function req(extra: Record<string, unknown> = {}) {
  return new NextRequest('http://localhost:3000/api/auth/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({ ...base, ...extra }),
  })
}

describe('POST /api/auth/signup attribution', () => {
  beforeEach(() => {
    h.state.updates = []
    h.state.updateResult = { error: null }
    h.ensureUserProfile.mockReset().mockResolvedValue(null)
  })

  it('writes sanitized attribution to the users row after profile creation', async () => {
    const res = await POST(req({ attribution: { source: 'LinkedIn', medium: 'bad value', heardFrom: 'youtube' } }))
    expect(res.status).toBe(200)
    expect(h.state.updates).toEqual([{ signup_source: 'linkedin', signup_heard_from: 'youtube' }])
  })

  it('succeeds when the columns are missing', async () => {
    h.state.updateResult = { error: { code: '42703', message: 'column "signup_source" does not exist' } }
    const res = await POST(req({ attribution: { source: 'linkedin' } }))
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
  })

  it('makes no attribution write when none is sent or all values are invalid', async () => {
    expect((await POST(req())).status).toBe(200)
    expect((await POST(req({ attribution: { source: '<x>', heardFrom: 'nope' } }))).status).toBe(200)
    expect((await POST(req({ attribution: 'garbage' }))).status).toBe(200)
    expect(h.state.updates).toEqual([])
  })
})
