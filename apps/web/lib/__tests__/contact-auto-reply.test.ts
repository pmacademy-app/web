import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../../app/api/contact/route'

const h = vi.hoisted(() => ({
  send: vi.fn(),
  switches: vi.fn(),
  used: new Map<string, number>(),
  jobs: [] as Array<() => Promise<void>>,
}))

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: (job: () => Promise<void>) => h.jobs.push(job),
}))
vi.mock('@/lib/supabase', () => {
  const chain: Record<string, unknown> = {}
  for (const name of ['from', 'insert', 'select', 'eq']) chain[name] = () => chain
  chain.single = async () => ({ data: { id: `m${Math.random()}` }, error: null })
  chain.maybeSingle = async () => ({ data: null, error: null })
  chain.rpc = async () => ({ data: true, error: null })
  return { createServiceRoleClient: () => chain }
})
vi.mock('@/lib/email', () => ({ sendEmail: h.send, maskEmail: () => '***' }))
vi.mock('@/lib/rate-limit', () => ({
  evaluateRateLimit: async () => ({ success: true, remaining: 1, resetInMs: 0 }),
  evaluatePersistentRateLimit: async (key: string, { limit }: { limit: number }) => {
    if (!key.startsWith('email_')) return { success: true, remaining: 1, resetInMs: 0 }
    h.used.set(key, (h.used.get(key) ?? 0) + 1)
    return { success: h.used.get(key)! <= limit, remaining: 0, resetInMs: 0 }
  },
}))
vi.mock('@/lib/auth', () => ({ getAuthenticatedUserFromRequest: async () => null }))
vi.mock('@/lib/notifications/feature-flags/service', () => ({ globalFeatureFlagService: { isEnabledAsync: async () => true } }))
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: { readSwitches: h.switches, getState: async () => ({ globalPause: false, dailyLimit: 1000 }) },
}))
vi.mock('@/lib/notifications/providers/provider-quota', () => ({
  reserveProviderQuota: async () => true,
  releaseProviderQuota: async () => {},
}))

const typed = { name: 'Zed Visitor', subject: 'Buy my thing', message: 'Visit spam.example now' }
const on = { globalPause: false, automations: [{ key: 'contact.auto_reply', enabled: true }] }

async function submit(email: string) {
  const res = await POST(new NextRequest('http://localhost/api/contact', { method: 'POST', body: JSON.stringify({ ...typed, email }) }))
  await Promise.all(h.jobs.splice(0).map((job) => job()))
  return res
}
const replies = () => h.send.mock.calls.map(([mail]) => mail).filter((mail) => mail.subject === 'We got your message')

beforeEach(() => {
  h.send.mockReset().mockResolvedValue({ success: true, provider: 'simulated' })
  h.switches.mockReset().mockResolvedValue(on)
  h.used.clear()
})

describe('contact auto-reply', () => {
  it('replies once, repeating nothing the visitor typed', async () => {
    await submit('a@example.com')
    const [reply] = replies()
    expect(reply.to).toBe('a@example.com')
    for (const value of Object.values(typed)) expect(reply.html + reply.text).not.toContain(value)
    expect(reply.html).not.toContain('Unsubscribe')
  })

  it('stays silent when the switch is off or unreadable', async () => {
    h.switches.mockResolvedValueOnce({ globalPause: false, automations: [{ key: 'contact.auto_reply', enabled: false }] })
    await submit('a@example.com')
    h.switches.mockRejectedValueOnce(new Error('db down'))
    expect((await submit('b@example.com')).status).toBe(200)
    expect(replies()).toEqual([])
  })

  it('sends one per address a day, without using up the total on repeats', async () => {
    await submit('a@example.com')
    await submit('A@example.com')
    expect(replies()).toHaveLength(1)
    expect(h.used.get('email_daily_total:contact.auto_reply')).toBe(1)
  })

  it('refuses the 16th of the day', async () => {
    h.used.set('email_daily_total:contact.auto_reply', 15)
    await submit('new@example.com')
    expect(replies()).toEqual([])
  })

  it('keeps the 200 when sending fails', async () => {
    h.send.mockRejectedValue(new Error('provider down'))
    const res = await submit('a@example.com')
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
  })
})
