import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  update: vi.fn(),
  filter: vi.fn(),
  metadata: vi.fn(async () => ({ error: null })),
  writeError: null as { code: string; message: string } | null,
}))
vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: () => ({
    auth: { admin: { updateUserById: h.metadata } },
    from: () => {
      const chain = {
        update: (patch: unknown) => (h.update(patch), chain),
        eq: () => chain,
        is: (...args: unknown[]) => (h.filter('is', ...args), chain),
        or: (...args: unknown[]) => (h.filter('or', ...args), chain),
        then: (resolve: (value: unknown) => unknown) => resolve({ error: h.writeError }),
      }
      return chain
    },
  }),
}))
vi.mock('@/lib/auth', () => ({ getAuthenticatedUserFromRequest: async () => ({ id: 'u1' }) }))
vi.mock('@/lib/rate-limit', () => ({ evaluatePersistentRateLimit: async () => ({ success: true, resetInMs: 0 }) }))

import { POST } from '@/app/api/user/quick-start/route'

const send = (body?: string) =>
  POST(new NextRequest('https://prodily.app/api/user/quick-start', { method: 'POST', body }))

beforeEach(() => {
  vi.clearAllMocks()
  h.writeError = null
})

describe('POST /api/user/quick-start', () => {
  it('saves only the flag when there is no body', async () => {
    expect((await send()).status).toBe(200)
    expect(h.metadata).toHaveBeenCalledOnce()
    expect(h.update).not.toHaveBeenCalled()
  })

  it('records an opened tour once and leaves it unfinished', async () => {
    expect((await send(JSON.stringify({ status: 'opened', step: 1 }))).status).toBe(200)
    expect(h.update).toHaveBeenCalledWith({ tour_status: 'opened', tour_step: 1, tour_at: expect.any(String) })
    expect(h.filter).toHaveBeenCalledWith('is', 'tour_status', null)
    expect(h.metadata).not.toHaveBeenCalled()
  })

  it('records the step a tour was skipped at without undoing a finished one', async () => {
    expect((await send(JSON.stringify({ status: 'skipped', step: 3 }))).status).toBe(200)
    expect(h.update).toHaveBeenCalledWith(expect.objectContaining({ tour_status: 'skipped', tour_step: 3 }))
    expect(h.filter).toHaveBeenCalledWith('or', 'tour_status.is.null,tour_status.neq.finished')
    expect(h.metadata).toHaveBeenCalledOnce()
  })

  it('still saves the flag before the columns exist', async () => {
    h.writeError = { code: 'PGRST204', message: 'no column' }
    expect((await send(JSON.stringify({ status: 'finished', step: 8 }))).status).toBe(200)
    expect(h.metadata).toHaveBeenCalledOnce()
  })

  it.each(['{', '{"status":"done","step":1}', '{"status":"finished","step":21}', '{"status":"finished","step":1,"userId":"x"}'])(
    'refuses %s',
    async (body) => {
      expect((await send(body)).status).toBe(400)
      expect(h.metadata).not.toHaveBeenCalled()
      expect(h.update).not.toHaveBeenCalled()
    }
  )
})
