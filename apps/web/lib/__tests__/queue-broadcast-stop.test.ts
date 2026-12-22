import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { processEmailQueue } from '../notifications/queue/processor'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

/**
 * A run claims up to 50 emails, sends a few and hands the rest back. A broadcast that was
 * cancelled or paused meanwhile must not keep going out through the emails it already queued.
 */
const h = vi.hoisted(() => {
  process.env.MARKETING_SEND_GAP_MS = '0'
  return { db: null as unknown, send: vi.fn() }
})
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn(), logErrorReport: vi.fn() }))
vi.mock('../../emails', () => ({ renderEmailTemplate: async () => ({ html: '<p>Hi</p>', text: 'Hi', subject: 'Hi' }) }))
vi.mock('../notifications/providers', () => ({ globalProviderRegistry: {}, sendEmailWithFailover: h.send }))
vi.mock('../notifications/providers/provider-quota', () => ({
  reserveProviderQuota: async () => true,
  releaseProviderQuota: async () => undefined,
}))

let db: CommsDb
const BROADCAST = uuid(9_001)

const email = (n: number, overrides: Row = {}): Row => ({
  id: uuid(n),
  user_id: uuid(n),
  to_email: `person${n}@example.com`,
  template_key: 'learning.weekly_recap',
  template_variables: {},
  status: 'pending',
  priority: 10,
  attempt_count: 0,
  max_attempts: 3,
  scheduled_at: '2026-01-01T00:00:00.000Z',
  next_retry_at: null,
  broadcast_id: BROADCAST,
  ...overrides,
})
const welcome = (n: number) => email(n, { template_key: 'auth.welcome', priority: 2, broadcast_id: null })

const statuses = () => db.tables.email_queue.map((row) => row.status)
const sentTo = () => h.send.mock.calls.map(([message]) => message.recipient.email)
const broadcastReads = () => db.log.filter((entry) => entry.table === 'email_broadcasts')

const HOUR = 60 * 60 * 1000

function setUp(broadcastStatus: string, emails: Row[], recipientFilters: Row = {}) {
  db = new CommsDb({
    email_queue: emails,
    email_broadcasts: [{ id: BROADCAST, status: broadcastStatus, recipient_filters: recipientFilters }],
  })
  const rpc = async (name: string, args: { p_batch_size: number }) => {
    if (name === 'increment_daily_email_quota') return { data: true, error: null }
    if (name !== 'claim_email_queue_items') return { data: [], error: null }
    // What the function in the database takes: waiting, due, and past its retry time.
    const isDue = (when: unknown) => Date.parse(String(when)) <= Date.now()
    const claimed = db.tables.email_queue
      .filter((row) => row.status === 'pending' || row.status === 'retrying')
      .filter((row) => isDue(row.scheduled_at) && (row.next_retry_at == null || isDue(row.next_retry_at)))
      .sort((a, b) => Number(a.priority) - Number(b.priority))
      .slice(0, args.p_batch_size)
    for (const row of claimed) {
      Object.assign(row, { status: 'processing', attempt_count: Number(row.attempt_count) + 1 })
    }
    return { data: claimed.map((row) => ({ ...row })), error: null }
  }
  h.db = Object.assign(db, { rpc })
}

beforeEach(() => {
  h.send.mockReset().mockResolvedValue({ success: true, provider: 'brevo', externalId: 'x', attempts: [] })
})

afterEach(() => vi.useRealTimers())

describe('a cancelled broadcast', () => {
  it('sends none of its waiting emails and leaves none for the next run', async () => {
    setUp('cancelled', Array.from({ length: 20 }, (_, index) => email(index + 1)))

    await processEmailQueue(50)

    expect(h.send).not.toHaveBeenCalled()
    expect(new Set(statuses())).toEqual(new Set(['skipped']))
    expect(db.tables.email_queue[0].skipped_reason).toBe('broadcast_cancelled')
  })

  it('is asked about once per run, however many emails it has', async () => {
    setUp('cancelled', Array.from({ length: 20 }, (_, index) => email(index + 1)))

    await processEmailQueue(50)

    expect(broadcastReads()).toHaveLength(1)
  })
})

it('an email an admin stopped while the run held it stays stopped', async () => {
  setUp('sending', Array.from({ length: 10 }, (_, index) => email(index + 1)))
  h.send.mockImplementation(async () => {
    for (const row of db.tables.email_queue) {
      if (row.status === 'processing') Object.assign(row, { status: 'skipped', skipped_reason: 'broadcast_cancelled' })
    }
    return { success: true, provider: 'brevo', externalId: 'x', attempts: [] }
  })

  await processEmailQueue(50)

  expect(statuses()).not.toContain('retrying')
  expect(statuses()).not.toContain('processing')
})

it('a paused broadcast keeps its emails waiting, without using up an attempt, until it goes on', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  setUp('paused', [email(1), email(2)])

  await processEmailQueue(50)
  expect(h.send).not.toHaveBeenCalled()
  expect(statuses()).toEqual(['retrying', 'retrying'])
  expect(db.tables.email_queue[0].attempt_count).toBe(0)

  // Not looked at again on every run while it waits.
  db.tables.email_broadcasts[0].status = 'completed'
  vi.setSystemTime(Date.now() + HOUR - 60_000)
  await processEmailQueue(50)
  expect(h.send).not.toHaveBeenCalled()

  vi.setSystemTime(Date.now() + 2 * 60_000)
  await processEmailQueue(50)
  expect(sentTo()).toEqual(['person1@example.com', 'person2@example.com'])
})

describe('what the admin console keeps in the filters', () => {
  it('a broadcast it is sending is stored as paused: its emails go out without waiting', async () => {
    setUp('paused', [email(1), email(2)], { userIds: [uuid(1), uuid(2)], sourceFilters: {}, sendingFrom: 'admin' })

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person1@example.com', 'person2@example.com'])
    expect(statuses()).toEqual(['delivered', 'delivered'])
  })

  it.each(['scheduled', 'sending', 'paused', 'completed', 'failed'])(
    'a cancel counts when the status says %s by now',
    async (status) => {
      setUp(status, [email(1), welcome(2)], {
        userIds: ['00000000-0000-0000-0000-000000000000'],
        sourceFilters: {},
        audienceIds: [uuid(1)],
        cancelledAt: '2026-12-23T00:00:00.000Z',
      })

      await processEmailQueue(50)

      expect(sentTo()).toEqual(['person2@example.com'])
      expect(db.tables.email_queue[0]).toMatchObject({ status: 'skipped', skipped_reason: 'broadcast_cancelled' })
    }
  )
})

it('a finished broadcast still sends what it queued', async () => {
  setUp('completed', [email(1), email(2)])

  await processEmailQueue(50)

  expect(statuses()).toEqual(['delivered', 'delivered'])
})

describe('someone who switched these emails off after the broadcast was queued', () => {
  it.each<[string, Row]>([
    ['all email', { all_email: false }],
    ['learning email', { learning_email: false }],
  ])('%s: gets nothing, the others do', async (_label, preferences) => {
    setUp('sending', [email(1), email(2)])
    db.tables.user_notification_preferences = [{ user_id: uuid(1), ...preferences }]

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person2@example.com'])
    expect(db.tables.email_queue[0]).toMatchObject({ status: 'skipped', skipped_reason: 'opted_out' })
  })

  it('still gets a welcome email', async () => {
    setUp('sending', [welcome(1)])
    db.tables.user_notification_preferences = [{ user_id: uuid(1), all_email: false }]

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person1@example.com'])
  })

  it('is not emailed when the choice cannot be read: the email waits', async () => {
    setUp('sending', [email(1)])
    db.fail('user_notification_preferences')

    await processEmailQueue(50)

    expect(h.send).not.toHaveBeenCalled()
    expect(statuses()).toEqual(['retrying'])
  })
})

describe('urgent mail is not held up', () => {
  it('goes out next to a cancelled broadcast', async () => {
    setUp('cancelled', [welcome(1), email(2)])

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person1@example.com'])
    expect(statuses()).toEqual(['delivered', 'skipped'])
  })

  it('goes out when the broadcasts cannot be read, while their emails wait', async () => {
    setUp('sending', [welcome(1), email(2)])
    db.fail('email_broadcasts')

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person1@example.com'])
    expect(statuses()).toEqual(['delivered', 'retrying'])
    expect(db.tables.email_queue[1].attempt_count).toBe(0)
  })

  it('does not cost a query when no email belongs to a broadcast', async () => {
    setUp('sending', [welcome(1)])

    await processEmailQueue(50)

    expect(broadcastReads()).toHaveLength(0)
    expect(statuses()).toEqual(['delivered'])
  })
})

it.each(['auth.verify_email', 'auth.password_reset', 'auth.email_change_verify'])(
  'a pause of all optional email does not hold back %s',
  async (templateKey) => {
    setUp('completed', [email(1, { template_key: templateKey, priority: 1, broadcast_id: null }), welcome(2)])
    db.tables.system_settings = [{ key: 'email_global_pause', value: { enabled: true } }]

    await processEmailQueue(50)

    expect(sentTo()).toEqual(['person1@example.com'])
    expect(statuses()[0]).toBe('delivered')
  }
)
