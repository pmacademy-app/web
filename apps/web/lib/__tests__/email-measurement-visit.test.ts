import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({
  email: null as Record<string, unknown> | null,
  userId: null as string | null,
  writeError: null as { code: string } | null,
  upsert: vi.fn(),
  update: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: () => ({
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        gte: () => chain,
        maybeSingle: async () => ({ data: table === 'email_queue' ? h.email : null, error: null }),
        upsert: async (row: unknown, options: unknown) => {
          h.upsert(row, options)
          return { error: h.writeError }
        },
        update: (patch: unknown) => {
          h.update(patch)
          return chain
        },
        then: (resolve: (value: unknown) => unknown) => resolve({ error: h.writeError }),
      }
      return chain
    },
  }),
}))
vi.mock('@/lib/auth', () => ({ getAuthenticatedUserFromRequest: async () => (h.userId ? { id: h.userId } : null) }))
vi.mock('@/lib/rate-limit', () => ({ evaluatePersistentRateLimit: async () => ({ success: true, resetInMs: 0 }) }))
vi.mock('@/lib/monitoring/log', () => ({
  log: { info: vi.fn(), warn: h.warn, error: vi.fn(), warnException: h.warn, exception: vi.fn() },
}))

import { POST } from '@/app/api/email/visit/route'
import { recordEmailSignIn } from '@/lib/notifications/email-visit'

const ID = '11111111-2222-4333-8444-555555555555'

function visit(host: string, cookie = '', body: unknown = { id: ID }) {
  return POST(
    new NextRequest(`https://${host}/api/email/visit`, {
      method: 'POST',
      headers: { host, cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  h.userId = null
  h.writeError = null
  h.email = { user_id: 'u1', template_key: 'k', status: 'delivered', delivered_at: new Date().toISOString() }
})

describe('POST /api/email/visit', () => {
  it('stores the first visit only, signed in when the session is the recipient', async () => {
    h.userId = 'u1'
    expect((await visit('dashboard.prodily.app')).status).toBe(204)
    expect(h.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ email_queue_id: ID, user_id: 'u1', already_signed_in: true, signed_in_at: expect.any(String) }),
      { onConflict: 'email_queue_id', ignoreDuplicates: true }
    )
    expect(h.update).toHaveBeenCalledOnce()
  })

  it.each([
    ['another learner is signed in', 'dashboard.prodily.app', 'u2', '', false],
    ['the dashboard has only the hint cookie', 'dashboard.prodily.app', null, 'prodily_signed_in=1', false],
    ['the main site has the hint cookie', 'prodily.app', null, 'prodily_signed_in=1', true],
    ['nobody is signed in', 'prodily.app', null, '', false],
  ])('signed in state when %s', async (_name, host, userId, cookie, expected) => {
    h.userId = userId
    await visit(host, cookie)
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ already_signed_in: expected })
    expect(h.update).toHaveBeenCalledTimes(expected ? 1 : 0)
  })

  it.each([
    ['unknown', null],
    ['undelivered', { status: 'pending', delivered_at: null }],
    ['old', { status: 'delivered', delivered_at: new Date(Date.now() - 31 * 86_400_000).toISOString() }],
  ])('ignores an %s email with the same answer', async (_name, row) => {
    h.email = row
    expect((await visit('prodily.app')).status).toBe(204)
    expect(h.upsert).not.toHaveBeenCalled()
  })

  it('refuses a body that is not exactly one uuid', async () => {
    expect((await visit('prodily.app', '', { id: 'x' })).status).toBe(400)
    expect((await visit('prodily.app', '', { id: ID, more: 1 })).status).toBe(400)
  })

  it('stays quiet while the table is missing', async () => {
    h.writeError = { code: 'PGRST205' }
    expect((await visit('prodily.app')).status).toBe(204)
    await expect(recordEmailSignIn('u1')).resolves.toBeUndefined()
    expect(h.warn).not.toHaveBeenCalled()
  })
})
