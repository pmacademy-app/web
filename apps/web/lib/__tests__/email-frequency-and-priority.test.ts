import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { enqueueNotificationItem, processEmailQueue } from '../notifications/queue/processor'
import { isFrequencyCapped, loadFrequencyHistory, type LearnerEmailHistory, type RegularEmailRow } from '../notifications/frequency-cap'
import { resolveLearnerTimezone } from '../notifications/timezone'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

const h = vi.hoisted(() => {
  process.env.MARKETING_SEND_GAP_MS = '0'
  process.env.MARKETING_SENDS_PER_RUN = '3'
  process.env.BREVO_API_KEY = 'test'
  process.env.RESEND_API_KEY = 'test'
  return {
    db: null as unknown,
    send: vi.fn(),
    reserve: vi.fn(),
    release: vi.fn(),
    counter: vi.fn(),
    claim: vi.fn(),
  }
})
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn(), logErrorReport: vi.fn() }))
vi.mock('../../emails', () => ({ renderEmailTemplate: async () => ({ html: '<p>Hi</p>', text: 'Hi', subject: 'Hi' }) }))
vi.mock('../notifications/providers', () => ({ globalProviderRegistry: {}, sendEmailWithFailover: h.send }))
vi.mock('../notifications/providers/provider-quota', () => ({
  reserveProviderQuota: h.reserve,
  releaseProviderQuota: h.release,
}))

const NOW = new Date('2026-12-25T06:00:00.000Z') // Friday 11:30 in India
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString()

let db: CommsDb

const row = (n: number, overrides: Row = {}): Row => ({
  id: uuid(n),
  user_id: uuid(n),
  to_email: `person${n}@example.com`,
  template_key: 'achievement.badge_earned',
  template_variables: {},
  status: 'pending',
  priority: 12,
  attempt_count: 0,
  max_attempts: 3,
  scheduled_at: ago(HOUR),
  created_at: ago(HOUR),
  next_retry_at: null,
  broadcast_id: null,
  delivered_at: null,
  ...overrides,
})
const delivered = (n: number, userN: number, at: string, overrides: Row = {}) =>
  row(n, { user_id: uuid(userN), status: 'delivered', delivered_at: at, created_at: at, ...overrides })
const learner = (n: number, overrides: Row = {}): Row => ({
  id: uuid(n),
  timezone: 'Asia/Kolkata',
  last_streak_date: '2026-12-24',
  created_at: ago(200 * DAY),
  ...overrides,
})

function setUp(emails: Row[], users: Row[] = emails.map((e) => learner(Number(String(e.user_id).slice(-12))))) {
  db = new CommsDb({ email_queue: emails, users: [...new Map(users.map((u) => [u.id, u])).values()] })
  const rpc = async (name: string, args: { p_batch_size: number }) => {
    if (name === 'increment_daily_email_quota') return h.counter()
    if (name !== 'claim_email_queue_items') return { data: [], error: null }
    h.claim()
    const due = (when: unknown) => Date.parse(String(when)) <= Date.now()
    const claimed = db.tables.email_queue
      .filter((r) => r.status === 'pending' || r.status === 'retrying')
      .filter((r) => due(r.scheduled_at) && (r.next_retry_at == null || due(r.next_retry_at)))
      .sort((a, b) => Number(a.priority) - Number(b.priority))
      .slice(0, args.p_batch_size)
    for (const r of claimed) Object.assign(r, { status: 'processing', attempt_count: Number(r.attempt_count) + 1 })
    // RETURNING does not keep the order.
    return { data: claimed.map((r) => ({ ...r })).reverse(), error: null }
  }
  h.db = Object.assign(db, { rpc })
}

const queue = () => db.tables.email_queue
const sentTo = () => h.send.mock.calls.map(([message]) => message.recipient.email)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  process.env.QUEUE_DISPATCH_CONCURRENCY = '5'
  h.send.mockReset().mockResolvedValue({ success: true, provider: 'brevo', externalId: 'x', attempts: [] })
  h.reserve.mockReset().mockResolvedValue(true)
  h.release.mockReset()
  h.counter.mockReset().mockReturnValue({ data: true, error: null })
  h.claim.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('order, expiry and the per-learner limit at send', () => {
  it('sends by priority even though the claim returns rows in any order', async () => {
    process.env.QUEUE_DISPATCH_CONCURRENCY = '1'
    setUp([row(1, { priority: 16, template_key: 'learning.weekly_recap' }), row(2, { priority: 15, template_key: 'nudge.portfolio_ready' })])
    await processEmailQueue(50)
    expect(sentTo()).toEqual(['person2@example.com', 'person1@example.com'])
  })

  it('drops an expired row before any quota', async () => {
    setUp([row(1, { template_variables: { expiresAt: ago(1000) } })])
    await processEmailQueue(50)
    expect(queue()[0]).toMatchObject({ status: 'skipped', skipped_reason: 'expired' })
    expect(h.reserve).not.toHaveBeenCalled()
    expect(h.counter).not.toHaveBeenCalled()
  })

  it('a badge and a level up queued together: one sends, the other waits and is then skipped', async () => {
    setUp([row(1), row(2, { user_id: uuid(1), template_key: 'achievement.level_up' })])
    await processEmailQueue(50)
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(queue().map((r) => r.status).sort()).toEqual(['delivered', 'retrying'])
    const waiting = queue().find((r) => r.status === 'retrying')!
    expect(waiting).toMatchObject({ attempt_count: 0, next_retry_at: new Date(NOW.getTime() + 5 * 60_000).toISOString() })

    vi.setSystemTime(NOW.getTime() + 6 * 60_000)
    await processEmailQueue(50)
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(waiting).toMatchObject({ status: 'skipped', skipped_reason: 'frequency_capped' })
  })

  it('the waiting email still goes out when the one it waited for failed', async () => {
    h.send.mockResolvedValueOnce({ success: false, error: 'timeout', attempts: [] })
    setUp([row(1), row(2, { user_id: uuid(1) })])
    await processEmailQueue(50)
    vi.setSystemTime(NOW.getTime() + 6 * 60_000)
    await processEmailQueue(50)
    expect(queue().filter((r) => r.status === 'delivered')).toHaveLength(1)
  })

  it('a failed send does not use up the learner day', async () => {
    process.env.QUEUE_DISPATCH_CONCURRENCY = '1'
    h.send.mockResolvedValueOnce({ success: false, error: 'timeout', attempts: [] })
    setUp([row(1), row(2, { user_id: uuid(1) })])
    await processEmailQueue(50)
    expect(h.send).toHaveBeenCalledTimes(2)
  })

  it('a retrying row is not counted against itself, and important mail is never counted', async () => {
    setUp([
      row(1, { status: 'retrying', attempt_count: 1 }),
      delivered(2, 1, ago(HOUR), { template_key: 'auth.welcome', priority: 2 }),
    ])
    await processEmailQueue(50)
    expect(h.send).toHaveBeenCalledTimes(1)
  })

  it('a broadcast over the limit waits until 03:00 UTC without blocking other mail, and is dropped after 7 days', async () => {
    const BROADCAST = uuid(9001)
    const broadcast = { template_key: 'learning.weekly_recap', priority: 17, broadcast_id: BROADCAST }
    setUp(
      [
        row(1, broadcast),
        row(2, { ...broadcast, created_at: ago(8 * DAY) }),
        row(3),
        delivered(11, 1, ago(HOUR)),
        delivered(12, 2, ago(HOUR)),
      ]
    )
    db.tables.email_broadcasts = [{ id: BROADCAST, status: 'sending', recipient_filters: {} }]
    await processEmailQueue(50)
    expect(sentTo()).toEqual(['person3@example.com'])
    expect(queue()[0]).toMatchObject({ status: 'retrying', attempt_count: 0 })
    expect(String(queue()[0].next_retry_at) >= '2026-12-26T03:00:00').toBe(true)
    expect(queue()[1]).toMatchObject({ status: 'skipped', skipped_reason: 'frequency_capped' })
  })

  it('waits five minutes when the history cannot be read, while important mail goes', async () => {
    setUp([row(1), row(2, { template_key: 'auth.welcome', priority: 2 })])
    db.fail('users')
    await processEmailQueue(50)
    expect(sentTo()).toEqual(['person2@example.com'])
    expect(queue()[0]).toMatchObject({ status: 'retrying', attempt_count: 0, next_retry_at: new Date(NOW.getTime() + 5 * 60_000).toISOString() })
  })
})

describe('spacing and daily limits', () => {
  it('takes slots only for rows that would be sent, defers the rest 60 s and stops draining', async () => {
    setUp([row(1), row(2), row(3), row(4), row(5), delivered(11, 1, ago(HOUR)), delivered(12, 2, ago(HOUR))])
    await processEmailQueue(5, { maxBatches: 5 })
    expect(h.send).toHaveBeenCalledTimes(3)

    h.send.mockClear()
    h.claim.mockClear()
    setUp([row(1), row(2), row(3), row(4), row(5)])
    await processEmailQueue(4, { maxBatches: 5 })
    expect(h.send).toHaveBeenCalledTimes(3)
    expect(h.claim).toHaveBeenCalledTimes(1)
    const spaced = queue().find((r) => r.error_message === 'Marketing send spacing')
    expect(spaced?.next_retry_at).toBe(new Date(NOW.getTime() + 60_000).toISOString())
  })

  it('one cap refusal defers the rest without more calls, and never touches the global counter', async () => {
    process.env.QUEUE_DISPATCH_CONCURRENCY = '1'
    h.reserve.mockResolvedValue(false)
    setUp([row(1), row(2), row(3), row(4), row(5)])
    await processEmailQueue(50)
    expect(h.reserve.mock.calls).toEqual([['brevo', 280], ['resend', 70]])
    expect(h.counter).not.toHaveBeenCalled()
    expect(queue().map((r) => r.error_message)).toEqual(Array(5).fill('Marketing daily cap reached'))
    expect(String(queue()[0].next_retry_at) >= '2026-12-26T03:00:00').toBe(true)
  })

  it('important mail never touches the global counter', async () => {
    h.counter.mockResolvedValue({ data: false, error: null })
    setUp([row(1, { template_key: 'achievement.capstone_published', priority: 5 })])
    await processEmailQueue(50)
    expect(h.counter).not.toHaveBeenCalled()
    expect(sentTo()).toEqual(['person1@example.com'])
  })

  it('important mail still sends after regular mail stops at 280 and 70', async () => {
    h.reserve.mockImplementation(async (provider: string, limit: number) => (provider === 'brevo' ? 280 : 70) < limit)
    setUp([row(1, { template_key: 'auth.welcome', priority: 2 }), row(2)])
    await processEmailQueue(50)
    expect(sentTo()).toEqual(['person1@example.com'])
  })

  it('a broadcast only asks Brevo', async () => {
    const BROADCAST = uuid(9001)
    h.reserve.mockResolvedValue(false)
    setUp([row(1, { template_key: 'learning.weekly_recap', priority: 17, broadcast_id: BROADCAST })])
    db.tables.email_broadcasts = [{ id: BROADCAST, status: 'sending', recipient_filters: {} }]
    await processEmailQueue(50)
    expect(h.reserve.mock.calls).toEqual([['brevo', 280]])
  })

  it('gives the provider reservation back when the global counter refuses', async () => {
    h.counter.mockReturnValue({ data: false, error: null })
    setUp([row(1)])
    await processEmailQueue(50)
    expect(h.release).toHaveBeenCalledWith('brevo')
    expect(h.send).not.toHaveBeenCalled()
    expect(queue()[0]).toMatchObject({ status: 'retrying', attempt_count: 0 })
  })
})

describe('the limit at queue time', () => {
  const enqueue = (overrides: Record<string, unknown> = {}) =>
    enqueueNotificationItem({
      userId: uuid(1),
      toEmail: 'person1@example.com',
      channel: 'email',
      templateKey: 'achievement.badge_earned',
      templateVariables: {},
      eventType: 'badge',
      category: 'achievements',
      ...overrides,
    })

  it('queues with its place in the order and its expiry', async () => {
    setUp([], [learner(1)])
    const result = await enqueue({ expiresAt: new Date('2026-12-25T18:30:00Z') })
    expect(result.success).toBe(true)
    expect(queue()[0]).toMatchObject({ priority: 12, template_variables: { expiresAt: '2026-12-25T18:30:00.000Z' } })
  })

  it('refuses a second one today and records it', async () => {
    setUp([delivered(11, 1, ago(HOUR))], [learner(1)])
    expect(await enqueue()).toMatchObject({ success: false, refusal: 'frequency_capped' })
    expect(db.tables.notification_events[0]).toMatchObject({ skipped_reason: 'frequency_capped' })
  })

  it('fails closed when the history cannot be read', async () => {
    setUp([], [learner(1)])
    db.fail('email_queue', 'select')
    expect(await enqueue()).toMatchObject({ success: false, refusal: 'check_failed' })
  })

  it('does not refuse broadcasts or important mail', async () => {
    setUp([delivered(11, 1, ago(HOUR))], [learner(1)])
    expect((await enqueue({ broadcastId: uuid(9001), priorityLevel: 'bulk' })).success).toBe(true)
    expect((await enqueue({ templateKey: 'achievement.certificate', category: 'certificates' })).success).toBe(true)
  })

  it('loads many learners at once', async () => {
    setUp([delivered(11, 1, ago(HOUR))], [learner(1), learner(2, { timezone: 'UTC' })])
    const histories = await loadFrequencyHistory(h.db as never, [uuid(1), uuid(2)])
    expect(isFrequencyCapped(histories.get(uuid(1))!)).toBe(true)
    expect(isFrequencyCapped(histories.get(uuid(2))!)).toBe(false)
    expect(histories.get(uuid(2))).toMatchObject({ timezone: 'Asia/Kolkata', studyTimezone: 'UTC' })
  })
})

describe('isFrequencyCapped', () => {
  const email = (deliveredAt: string, overrides: Partial<RegularEmailRow> = {}): RegularEmailRow => ({
    id: deliveredAt,
    template_key: 'achievement.badge_earned',
    broadcast_id: null,
    status: 'delivered',
    delivered_at: deliveredAt,
    idempotency_key: null,
    ...overrides,
  })
  const history = (emails: RegularEmailRow[], lastStudyDate = '2026-12-24'): LearnerEmailHistory => ({
    timezone: 'Asia/Kolkata',
    studyTimezone: 'Asia/Kolkata',
    lastStudyDate,
    signedUpAt: ago(200 * DAY),
    emails,
  })

  it('counts the day from India midnight, not UTC midnight', () => {
    // 18:29 UTC on the 24th is 23:59 on the 24th in India; 18:31 is the 25th.
    expect(isFrequencyCapped(history([email('2026-12-24T18:29:00.000Z')]), NOW)).toBe(false)
    expect(isFrequencyCapped(history([email('2026-12-24T18:31:00.000Z')]), NOW)).toBe(true)
  })

  it('allows 3 in the last 7 local days, today included', () => {
    const two = [email('2026-12-19T06:00:00.000Z'), email('2026-12-21T06:00:00.000Z')]
    expect(isFrequencyCapped(history(two), NOW)).toBe(false)
    expect(isFrequencyCapped(history([...two, email('2026-12-23T06:00:00.000Z')]), NOW)).toBe(true)
    // The 18th is the eighth day back and no longer counts.
    expect(isFrequencyCapped(history([...two, email('2026-12-18T06:00:00.000Z')]), NOW)).toBe(false)
  })

  it('a learner quiet for 30 days gets 1 a week', () => {
    const one = [email('2026-12-21T06:00:00.000Z')]
    expect(isFrequencyCapped(history(one, '2026-11-25'), NOW)).toBe(true) // 30 days
    expect(isFrequencyCapped(history(one, '2026-11-26'), NOW)).toBe(false) // 29 days
  })

  it('waiting emails count as today, but not waiting broadcasts or digests, and none at send', () => {
    const waiting = (overrides: Partial<RegularEmailRow> = {}) =>
      history([email('w', { status: 'pending', delivered_at: null, ...overrides })])
    expect(isFrequencyCapped(waiting(), NOW)).toBe(true)
    expect(isFrequencyCapped(waiting({ broadcast_id: 'b' }), NOW)).toBe(false)
    expect(isFrequencyCapped(waiting({ template_key: 'lifecycle.weekly_digest' }), NOW)).toBe(false)
    expect(isFrequencyCapped(waiting(), NOW, { deliveredOnly: true })).toBe(false)
  })
})

it.each([
  ['Europe/London', 'Asia/Tokyo', 'Europe/London'],
  ['UTC', 'Asia/Tokyo', 'Asia/Tokyo'],
  [null, 'UTC', 'Asia/Kolkata'],
  ['Not/AZone', undefined, 'Asia/Kolkata'],
])('resolveLearnerTimezone(%s, %s) is %s', (user, preference, zone) => {
  expect(resolveLearnerTimezone(user, preference)).toBe(zone)
})
