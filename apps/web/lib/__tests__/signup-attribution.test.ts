import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: () => ({ from: () => ({ insert: h.insert }) }),
}))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn() }))

import {
  HEARD_FROM_OPTIONS,
  readUtmFromSearchParams,
  sanitizeAttributionValue,
  sanitizeSignupAttribution,
  withForwardedUtm,
} from '@/lib/attribution/signup-attribution'
import { persistSignupAttribution, runWithSignupAttribution } from '@/lib/attribution/signup-attribution-server'
import { trackProductEvent } from '@/lib/events/product-events'

const USER_ID = '11111111-1111-4111-8111-111111111111'

describe('sanitizeAttributionValue', () => {
  it('trims and lowercases', () => {
    expect(sanitizeAttributionValue('  LinkedIn ')).toBe('linkedin')
  })
  it('keeps [a-z0-9_.-]', () => {
    expect(sanitizeAttributionValue('Spring_2026.launch-v2')).toBe('spring_2026.launch-v2')
  })
  it('drops values with other characters', () => {
    expect(sanitizeAttributionValue('a b')).toBeNull()
    expect(sanitizeAttributionValue('<script>')).toBeNull()
    expect(sanitizeAttributionValue("x';drop")).toBeNull()
    expect(sanitizeAttributionValue('café')).toBeNull()
  })
  it('drops empty, non-string and over-64 values', () => {
    expect(sanitizeAttributionValue('')).toBeNull()
    expect(sanitizeAttributionValue('   ')).toBeNull()
    expect(sanitizeAttributionValue(42)).toBeNull()
    expect(sanitizeAttributionValue('a'.repeat(65))).toBeNull()
    expect(sanitizeAttributionValue('a'.repeat(64))).toBe('a'.repeat(64))
  })
})

describe('sanitizeSignupAttribution', () => {
  it('returns null for non-objects and empty results', () => {
    expect(sanitizeSignupAttribution(null)).toBeNull()
    expect(sanitizeSignupAttribution('x')).toBeNull()
    expect(sanitizeSignupAttribution([])).toBeNull()
    expect(sanitizeSignupAttribution({ source: '!!' })).toBeNull()
  })
  it('keeps valid fields and drops invalid ones', () => {
    expect(
      sanitizeSignupAttribution({ source: 'LinkedIn', medium: 'bad value', campaign: 'dec', heardFrom: 'youtube', extra: 'x' })
    ).toEqual({ source: 'linkedin', campaign: 'dec', heardFrom: 'youtube' })
  })
  it('only accepts the fixed heard-from options', () => {
    expect(sanitizeSignupAttribution({ heardFrom: 'tiktok' })).toBeNull()
    for (const o of HEARD_FROM_OPTIONS) {
      expect(sanitizeSignupAttribution({ heardFrom: o.value })).toEqual({ heardFrom: o.value })
    }
  })
})

describe('readUtmFromSearchParams and withForwardedUtm', () => {
  it('reads utm_* and ignores ref', () => {
    expect(readUtmFromSearchParams({ utm_source: 'Instagram', utm_medium: ['social', 'x'], ref: 'abc' })).toEqual({
      source: 'instagram',
      medium: 'social',
    })
  })
  it('forwards sanitized utm to a link and keeps existing params and hash', () => {
    expect(withForwardedUtm('https://dashboard.prodily.app/signup', '?utm_source=LinkedIn&utm_content=a%20b&x=1')).toBe(
      'https://dashboard.prodily.app/signup?utm_source=linkedin'
    )
    expect(withForwardedUtm('/signup?utm_source=keep#top', '?utm_source=other&utm_medium=social')).toBe(
      '/signup?utm_source=keep&utm_medium=social#top'
    )
  })
  it('leaves the link alone when there is nothing to forward', () => {
    expect(withForwardedUtm('/signup', '?foo=bar')).toBe('/signup')
  })
})

describe('persistSignupAttribution', () => {
  const clientWith = (result: unknown) => {
    const eq = vi.fn().mockResolvedValue(result)
    h.update.mockReturnValue({ eq })
    return { client: { from: vi.fn(() => ({ update: h.update })) } as never, eq }
  }
  beforeEach(() => h.update.mockReset())

  it('writes the five columns when present', async () => {
    const { client, eq } = clientWith({ error: null })
    const ok = await persistSignupAttribution(client, USER_ID, {
      source: 'linkedin', medium: 'social', campaign: 'dec', content: 'a', heardFrom: 'other',
    })
    expect(ok).toBe(true)
    expect(h.update).toHaveBeenCalledWith({
      signup_source: 'linkedin', signup_medium: 'social', signup_campaign: 'dec', signup_content: 'a', signup_heard_from: 'other',
    })
    expect(eq).toHaveBeenCalledWith('id', USER_ID)
  })
  it('does not touch the database without attribution', async () => {
    const { client } = clientWith({ error: null })
    expect(await persistSignupAttribution(client, USER_ID, null)).toBe(false)
    expect(h.update).not.toHaveBeenCalled()
  })
  it('swallows a missing-column error (migration not applied)', async () => {
    for (const code of ['42703', 'PGRST204']) {
      const { client } = clientWith({ error: { code, message: 'column does not exist' } })
      await expect(persistSignupAttribution(client, USER_ID, { source: 'x' })).resolves.toBe(false)
    }
  })
  it('swallows a thrown error', async () => {
    const client = { from: () => { throw new Error('boom') } } as never
    await expect(persistSignupAttribution(client, USER_ID, { source: 'x' })).resolves.toBe(false)
  })
})

describe('signup product event properties', () => {
  beforeEach(() => h.insert.mockReset().mockResolvedValue({ error: null }))

  it('adds attribution to the signup event inside the scope', async () => {
    await runWithSignupAttribution({ source: 'linkedin', heardFrom: 'youtube' }, () =>
      trackProductEvent('signup', USER_ID, { provider: 'email' })
    )
    expect(h.insert.mock.calls[0][0].properties).toEqual({
      provider: 'email', utm_source: 'linkedin', heard_from: 'youtube',
    })
  })
  it('does not add it outside the scope or to other events', async () => {
    await trackProductEvent('signup', USER_ID, { provider: 'email' })
    expect(h.insert.mock.calls[0][0].properties).toEqual({ provider: 'email' })
    await runWithSignupAttribution({ source: 'x' }, () => trackProductEvent('onboarding_completed', USER_ID, {}))
    expect(h.insert.mock.calls[1][0].properties).toEqual({})
  })
  it('still records the event without attribution when it would exceed the cap', async () => {
    await runWithSignupAttribution({ source: 'x' }, () =>
      trackProductEvent('signup', USER_ID, { pad: 'p'.repeat(4080) })
    )
    expect(h.insert).toHaveBeenCalledTimes(1)
    expect(h.insert.mock.calls[0][0].properties).toEqual({ pad: 'p'.repeat(4080) })
  })
})

describe('Google OAuth carry-through', () => {
  it('buildGoogleStartHref forwards utm and heard_from', async () => {
    const { buildGoogleStartHref } = await import('@/lib/auth/google-auth')
    const href = buildGoogleStartHref({ consent: true, ref: 'abc', attribution: { source: 'linkedin', campaign: 'dec', heardFrom: 'youtube' } })
    const q = new URLSearchParams(href.split('?')[1])
    expect(q.get('utm_source')).toBe('linkedin')
    expect(q.get('utm_campaign')).toBe('dec')
    expect(q.get('heard_from')).toBe('youtube')
    expect(q.get('ref')).toBe('abc')
    expect(buildGoogleStartHref({ attribution: null })).toBe('/api/auth/google')
  })
  it('the signed intent round-trips attribution and re-sanitizes it', async () => {
    const { signOAuthIntent, verifyOAuthIntent } = await import('@/lib/auth/oauth-intent')
    const secret = 's'.repeat(40)
    const base = { terms: true, age: true, ref: null, next: '/dashboard', iat: Date.now() }
    const ok = verifyOAuthIntent(signOAuthIntent({ ...base, attr: { source: 'linkedin', heardFrom: 'other' } }, secret), secret)
    expect(ok?.attr).toEqual({ source: 'linkedin', heardFrom: 'other' })
    const bad = verifyOAuthIntent(
      signOAuthIntent({ ...base, attr: { source: '<x>', heardFrom: 'nope' } as never }, secret), secret)
    expect(bad).not.toBeNull()
    expect(bad).not.toHaveProperty('attr')
    expect(verifyOAuthIntent(signOAuthIntent(base, secret), secret)).not.toHaveProperty('attr')
  })
})
