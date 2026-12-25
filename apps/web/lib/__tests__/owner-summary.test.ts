import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Query {
  table: string
  columns: string
  filters: [string, string, unknown][]
}

const h = vi.hoisted(() => ({
  queries: [] as { table: string; columns: string; filters: [string, string, unknown][] }[],
  ledger: new Map<string, string>(),
  fail: new Set<string>(),
  counts: {} as Record<string, number>,
  quota: [] as Record<string, unknown>[],
  send: vi.fn(),
  render: vi.fn(),
  switches: vi.fn(),
}))

vi.mock('@/lib/supabase', () => {
  const result = (q: Query) => {
    // Its key is user and lesson.
    const columns = [q.columns, ...q.filters.map(([, column]) => column)]
    if (q.table === 'user_lesson_progress' && columns.includes('id')) return { data: null, count: null, error: { message: 'no column id' } }
    if (h.fail.has(q.table)) return { data: null, count: null, error: { message: 'boom' } }
    if (q.table === 'email_send_ledger' && q.columns === 'status') {
      const status = h.ledger.get(String(q.filters[0][2]))
      return { data: status ? { status } : null, error: null }
    }
    if (q.table === 'system_settings') return { data: null, error: null }
    if (q.table === 'email_provider_quota') return { data: h.quota, error: null }
    return { data: [], count: h.counts[q.table] ?? 0, error: null }
  }
  const builder = (table: string) => {
    const q: Query = { table, columns: '', filters: [] }
    h.queries.push(q)
    const chain: unknown = new Proxy(
      {},
      {
        get(_, method: string) {
          if (method === 'then') return (resolve: (value: unknown) => void) => resolve(result(q))
          return (a?: unknown, b?: unknown) => {
            if (method === 'select') q.columns = String(a)
            else q.filters.push([method, String(a), b])
            return chain
          }
        },
      }
    )
    return chain
  }
  return { createServiceRoleClient: () => ({ from: builder, rpc: (fn: string) => builder(fn) }) }
})

vi.mock('@/lib/email-governance', () => ({ sendGovernedEmail: h.send }))
vi.mock('@/lib/notifications/automations/service', () => ({
  EmailAutomationsService: { readSwitches: h.switches },
}))
vi.mock('@/emails', () => ({ renderEmailTemplate: h.render }))

import { sendOwnerSummary } from '@/lib/growth/owner-summary'

/** 9:00 AM IST on 26 December. */
const NINE_IST = new Date('2026-12-26T03:30:00Z')
const run = (now = NINE_IST) => sendOwnerSummary({ now })
const props = () => h.render.mock.calls[0][1]

beforeEach(() => {
  h.queries.length = 0
  h.ledger.clear()
  h.fail.clear()
  h.quota = []
  h.counts = { capstone_submissions: 2, users: 4 }
  h.render.mockReset().mockResolvedValue({ subject: 's', html: 'h', text: 't' })
  h.switches.mockReset().mockResolvedValue({ globalPause: false, automations: [{ key: 'owner.daily_summary', enabled: true }] })
  h.send.mockReset().mockImplementation(async ({ idempotencyKey }) => {
    h.ledger.set(idempotencyKey, 'sent')
    return { sent: true }
  })
  vi.stubEnv('OWNER_SUMMARY_EMAIL', 'owner@example.com')
  vi.stubEnv('ADMIN_SITE_URL', 'https://admin.example.com')
})

describe('sendOwnerSummary', () => {
  it('sends once for one India day and builds nothing on the repeat', async () => {
    expect(await run()).toEqual({ status: 'sent' })
    expect(h.send.mock.calls[0][0]).toMatchObject({
      purpose: 'owner.daily_summary',
      to: 'owner@example.com',
      idempotencyKey: 'owner-summary:2026-12-26',
    })
    h.queries.length = 0
    expect(await run(new Date('2026-12-26T04:30:00Z'))).toEqual({ status: 'skipped', reason: 'already_sent' })
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(h.queries.map((q) => q.table)).toEqual(['email_send_ledger'])
  })

  it('tries again after a failed send', async () => {
    h.send.mockImplementationOnce(async ({ idempotencyKey }) => {
      h.ledger.set(idempotencyKey, 'failed')
      return { sent: false, error: 'provider down' }
    })
    expect(await run()).toEqual({ status: 'failed', reason: 'send_failed' })
    expect(await run()).toEqual({ status: 'sent' })
  })

  it('counts yesterday from India midnight to India midnight', async () => {
    await run()
    const signups = h.queries.find((q) => q.table === 'users')!
    expect(signups.filters).toEqual([
      ['gte', 'created_at', '2026-12-24T18:30:00.000Z'],
      ['lt', 'created_at', '2026-12-25T18:30:00.000Z'],
    ])
  })

  it.each(['2026-12-26T02:59:00Z', '2026-12-26T07:00:00Z'])('does nothing at %s', async (at) => {
    expect(await run(new Date(at))).toEqual({ status: 'skipped', reason: 'outside_hours' })
    expect(h.send).not.toHaveBeenCalled()
  })

  it.each(['', 'not-an-address'])('skips without a usable address (%j)', async (value) => {
    vi.stubEnv('OWNER_SUMMARY_EMAIL', value)
    expect(await run()).toEqual({ status: 'skipped', reason: 'no_recipient' })
    expect(h.queries).toEqual([])
  })

  it('skips when switched off or paused', async () => {
    h.switches.mockResolvedValueOnce({ globalPause: false, automations: [{ key: 'owner.daily_summary', enabled: false }] })
    expect(await run()).toEqual({ status: 'skipped', reason: 'switched_off' })
    h.switches.mockResolvedValueOnce({ globalPause: true, automations: [{ key: 'owner.daily_summary', enabled: true }] })
    expect(await run()).toEqual({ status: 'skipped', reason: 'global_pause' })
    expect(h.send).not.toHaveBeenCalled()
  })

  it('does not throw when the switches cannot be read', async () => {
    h.switches.mockRejectedValueOnce(new Error('down'))
    expect(await run()).toEqual({ status: 'failed', reason: 'error' })
  })

  it('sends nothing when nothing is waiting', async () => {
    h.counts = { users: 1 }
    expect(await run()).toEqual({ status: 'skipped', reason: 'nothing_waiting' })
    expect(h.send).not.toHaveBeenCalled()
  })

  it('goes out for an alert alone, and says when the alerts could not be checked', async () => {
    h.counts = {}
    expect(await run()).toEqual({ status: 'sent' })
    expect(props().problems).toEqual([
      { message: 'No signups in the last 3 days', url: 'https://admin.example.com/admin/analytics?tab=growth' },
    ])
    h.ledger.clear()
    h.render.mockClear()
    h.fail.add('email_suppressions')
    await run()
    expect(props().problems).toContainEqual({ message: 'Growth and email alerts: could not be read' })
  })

  it('warns about the tighter of today and yesterday, and counts nothing left on a service without credit', async () => {
    const day = { provider: 'resend', quota_day: '2026-12-25', sent_count: 95, exhausted_at: null }
    h.quota = [day, { ...day, provider: 'brevo', sent_count: 280 }]
    await run()
    expect(props().problems).toEqual([])
    h.ledger.clear()
    h.render.mockClear()
    h.quota = [day, { ...day, provider: 'brevo', sent_count: 200, exhausted_at: '2026-12-25T10:00:00Z' }]
    await run()
    expect(props().problems[0].message).toBe('Only 5 emails were left for the day')
  })

  it('goes out every Monday with the week and the one before', async () => {
    h.counts = { users: 4 }
    // Monday in India, still Sunday evening in New York.
    expect(await run(new Date('2026-12-28T03:30:00Z'))).toEqual({ status: 'sent' })
    expect(props().week).toContainEqual({ label: 'Signups', thisWeek: 4, lastWeek: 4 })
    const from = h.queries.filter((q) => q.table === 'users').map((q) => q.filters.map(([, , at]) => at))
    expect(from).toContainEqual(['2026-12-20T18:30:00.000Z', '2026-12-27T18:30:00.000Z'])
    expect(from).toContainEqual(['2026-12-13T18:30:00.000Z', '2026-12-20T18:30:00.000Z'])
  })

  it('has no week on other days', async () => {
    await run()
    expect(props().week).toBeUndefined()
  })

  it('does not build past the deadline', async () => {
    expect(await sendOwnerSummary({ now: NINE_IST, deadlineMs: Date.now() - 1 })).toEqual({
      status: 'skipped',
      reason: 'out_of_time',
    })
    expect(h.queries).toEqual([])
  })

  it('shows a failed read as null and still sends', async () => {
    h.fail.add('users').add('testimonials').add('email_queue')
    expect(await run()).toEqual({ status: 'sent' })
    const { needsYou, yesterday, problems } = props()
    expect(needsYou).toContainEqual(expect.objectContaining({ label: 'Testimonials to review', count: null }))
    expect(yesterday).toContainEqual({ label: 'Signups', value: null })
    expect(yesterday).toContainEqual({ label: 'First lessons finished', value: 0 })
    expect(yesterday).toContainEqual({ label: 'Lessons finished', value: 0 })
    expect(yesterday).toContainEqual({ label: 'Regular emails sent', value: null })
    expect(problems[0].message).toBe('Failed emails, last 7 days: could not be read')
  })

  it('links to the admin pages and leaves links out without an admin host', async () => {
    await run()
    expect(props().needsYou[0]).toEqual({
      label: 'Capstones to review',
      count: 2,
      url: 'https://admin.example.com/admin/moderation?tab=capstones',
    })
    h.ledger.clear()
    h.render.mockClear()
    vi.stubEnv('ADMIN_SITE_URL', '')
    await run()
    expect(props().needsYou[0].url).toBeUndefined()
    expect(props().adminUrl).toBeUndefined()
  })

  it('reads no personal columns', async () => {
    await run()
    for (const q of h.queries) expect(q.columns).not.toMatch(/\*|email|name|message|subject|body/)
    expect(JSON.stringify(props())).not.toContain('@')
  })
})
