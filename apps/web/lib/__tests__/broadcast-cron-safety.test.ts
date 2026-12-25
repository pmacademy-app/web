import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BroadcastRefusedError, BroadcastService } from '../broadcasts/broadcast-service'
import { globalFeatureFlagService } from '../notifications/feature-flags/service'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

/**
 * The scheduled run emails real learners. These tests cover what it must never do: send an old
 * broadcast, write over a cancel, or finish while people are still waiting. The queue and its
 * checks are the real ones; only the database is a fake and no email leaves it.
 */
const h = vi.hoisted(() => ({
  db: null as unknown,
  logSystemError: vi.fn(),
  processEmailQueue: vi.fn(async () => ({ processed: 0 })),
}))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: h.logSystemError, logErrorReport: vi.fn() }))
vi.mock('@/lib/notifications/queue/processor', async (original) => ({
  ...(await original<typeof import('@/lib/notifications/queue/processor')>()),
  processEmailQueue: h.processEmailQueue,
}))

const HOUR = 60 * 60 * 1000
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString()

let db: CommsDb

const people = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: uuid(index + 1),
    email: `person${index + 1}@example.com`,
    name: `Person ${index + 1}`,
    created_at: '2026-01-01T00:00:00.000Z',
  }))

const broadcast = (overrides: Row = {}): Row => ({
  id: uuid(9_001),
  name: 'New lessons',
  template_key: 'learning.weekly_recap',
  subject_override: null,
  batch_size: 100,
  status: 'scheduled',
  recipient_filters: {},
  scheduled_at: hoursAgo(1),
  started_at: null,
  completed_at: null,
  sent_count: 0,
  failed_count: 0,
  skipped_count: 0,
  total_recipients: null,
  last_batch_index: 0,
  ...overrides,
})

const stored = (id: unknown = uuid(9_001)) => db.tables.email_broadcasts.find((row) => row.id === id)!
const queue = () => db.tables.email_queue
const run = () => BroadcastService.processScheduledBroadcasts()
const logged = (operation: string) =>
  h.logSystemError.mock.calls.map(([entry]) => entry).filter((entry) => entry.operation.startsWith(operation))

beforeEach(async () => {
  vi.clearAllMocks()
  db = new CommsDb({ users: people(3), email_queue: [], email_broadcasts: [broadcast()], system_errors: [] })
  h.db = db
  // The real logger stores the incident, and the next run looks for it.
  h.logSystemError.mockImplementation(async (entry) => {
    db.tables.system_errors.push({ operation: entry.operation, details: entry.details, timestamp: new Date().toISOString() })
    return 'incident'
  })
  await globalFeatureFlagService.ensureHydrated(true)
})

afterEach(() => vi.useRealTimers())

describe('old broadcasts are never sent', () => {
  const tooOld: Array<[string, Row]> = [
    ['scheduled more than 48 hours ago', { scheduled_at: hoursAgo(49) }],
    ['started more than 48 hours ago', { status: 'sending', started_at: hoursAgo(49), last_batch_index: 2 }],
    ['sending with no start time', { status: 'sending', started_at: null }],
    // The admin console finishes what it started by hand.
    ['sending with no scheduled time', { status: 'sending', started_at: hoursAgo(1), scheduled_at: null }],
  ]

  it.each(tooOld)('%s: nobody is emailed and the row is left as it is', async (_label, overrides) => {
    db.tables.email_broadcasts = [broadcast(overrides)]
    const before = structuredClone(stored())

    expect(await run()).toEqual({ processed: 0, errors: 0 })

    expect(queue()).toHaveLength(0)
    expect(stored()).toEqual(before)
  })

  it('raises one incident for all of them, once, however often the job runs', async () => {
    db.tables.email_broadcasts = [
      broadcast({ id: uuid(9_001), scheduled_at: hoursAgo(49) }),
      broadcast({ id: uuid(9_002), status: 'sending', started_at: hoursAgo(300) }),
    ]

    await run()
    await run()
    await run()

    const incidents = logged('email_broadcast_too_old')
    expect(incidents).toHaveLength(1)
    expect(incidents[0].severity).toBe('warning')
    expect(incidents[0].details.broadcastIds).toEqual([uuid(9_001), uuid(9_002)])
  })

  it('reports a broadcast that becomes too old later on its own', async () => {
    db.tables.email_broadcasts = [broadcast({ id: uuid(9_001), scheduled_at: hoursAgo(49) })]
    await run()
    db.tables.email_broadcasts.push(broadcast({ id: uuid(9_002), scheduled_at: hoursAgo(50) }))
    await run()

    expect(logged('email_broadcast_too_old').map((entry) => entry.details.broadcastIds)).toEqual([
      [uuid(9_001)],
      [uuid(9_002)],
    ])
  })

  it('stays quiet when it cannot tell whether it has already reported them', async () => {
    db.tables.email_broadcasts = [broadcast({ scheduled_at: hoursAgo(49) })]
    db.fail('system_errors', 'select')

    await run()

    expect(h.logSystemError).not.toHaveBeenCalled()
  })

  it('still sends what is due today and continues what started today', async () => {
    db.tables.email_broadcasts = [
      broadcast({ id: uuid(9_001), scheduled_at: hoursAgo(47) }),
      broadcast({ id: uuid(9_002), status: 'sending', started_at: hoursAgo(47), last_batch_index: 1 }),
      broadcast({ id: uuid(9_003), scheduled_at: new Date(Date.now() + HOUR).toISOString() }),
    ]

    expect(await run()).toEqual({ processed: 2, errors: 0 })
    expect(stored(uuid(9_001)).status).toBe('completed')
    expect(stored(uuid(9_002)).status).toBe('completed')
    expect(stored(uuid(9_003)).status).toBe('scheduled')
    expect(queue()).toHaveLength(6)
  })
})

describe('everyone gets it once', () => {
  it('sends in batches until nobody is left, past 200 people', async () => {
    db.tables.users = people(450)
    db.tables.email_broadcasts = [broadcast({ batch_size: 200 })]

    await run()
    expect(stored()).toMatchObject({ status: 'sending', sent_count: 200, total_recipients: 450 })
    await run()
    await run()

    expect(stored()).toMatchObject({ status: 'completed', sent_count: 450, failed_count: 0, skipped_count: 0 })
    expect(new Set(queue().map((row) => row.user_id)).size).toBe(450)
    await run()
    expect(queue()).toHaveLength(450)
  })

  it('writes only to the people an admin confirmed, and to nobody when that list is empty', async () => {
    db.tables.email_broadcasts = [
      broadcast({ id: uuid(9_001), recipient_filters: { userIds: [uuid(2)], sourceFilters: {} } }),
      broadcast({ id: uuid(9_002), recipient_filters: { userIds: [], sourceFilters: {} } }),
    ]

    await run()

    expect(queue().map((row) => [row.broadcast_id, row.user_id])).toEqual([[uuid(9_001), uuid(2)]])
    expect(stored(uuid(9_002)).status).toBe('completed')
  })

  it.each(['all_email', 'product_updates_email'])('records people who opted out (%s) as skipped with the reason, not as failed', async (setting) => {
    db.tables.user_notification_preferences = [{ user_id: uuid(2), [setting]: false }]

    await run()

    expect(queue().find((row) => row.user_id === uuid(2))).toMatchObject({
      status: 'skipped',
      skipped_reason: 'opted_out',
    })
    expect(stored()).toMatchObject({ status: 'completed', sent_count: 2, skipped_count: 1, failed_count: 0 })
  })
})

describe('a cancel holds', () => {
  it('when it comes in while people are being added, and their waiting emails are stopped', async () => {
    db.beforeQuery = ({ table, op }) => {
      if (table === 'email_queue' && op === 'insert') stored().status = 'cancelled'
    }

    await run()

    expect(stored().status).toBe('cancelled')
    expect(queue().length).toBeGreaterThan(0)
    expect(queue().every((row) => row.status === 'skipped' && row.skipped_reason === 'broadcast_cancelled')).toBe(true)
  })

  it('when it comes in just before the run takes the broadcast', async () => {
    db.beforeQuery = ({ table }) => {
      if (table === 'email_suppressions') stored().status = 'cancelled'
    }

    await run()

    expect(stored().status).toBe('cancelled')
    expect(queue()).toHaveLength(0)
  })
})

describe('one that an admin takes back while another one is being queued', () => {
  const SECOND = uuid(9_002)
  const cancelledAt = '2026-12-23T00:00:00.000Z'
  const changes: Array<[string, Row]> = [
    ['moved back to draft', { status: 'draft', scheduled_at: null }],
    ['moved back to draft with its time kept', { status: 'draft' }],
    ['moved to tomorrow', { scheduled_at: hoursAgo(-24) }],
    ['taken over by the admin console', { status: 'paused', recipient_filters: { userIds: [uuid(1)], sourceFilters: {}, sendingFrom: 'admin' } }],
    ['cancelled', { status: 'cancelled', scheduled_at: null, recipient_filters: { userIds: [uuid(1)], sourceFilters: {}, cancelledAt } }],
  ]
  const changeSecondAt = (change: Row, isMoment: (query: { table: string; op: string; payload: unknown }) => boolean) => {
    let isChanged = false
    db.beforeQuery = (query) => {
      if (isChanged || !isMoment(query)) return
      isChanged = true
      Object.assign(stored(SECOND), change)
    }
  }
  const expectUntouched = (change: Row) => {
    expect(queue().filter((row) => row.broadcast_id === SECOND)).toHaveLength(0)
    expect(stored(SECOND)).toMatchObject({ status: 'scheduled', last_batch_index: 0, ...change })
    expect(stored().status).toBe('completed')
    expect(h.logSystemError).not.toHaveBeenCalled()
  }

  beforeEach(() => {
    db.tables.email_broadcasts = [broadcast({ scheduled_at: hoursAgo(2) }), broadcast({ id: SECOND })]
  })

  it.each(changes)('%s: nobody is emailed', async (_label, change) => {
    changeSecondAt(change, ({ table, op }) => table === 'email_queue' && op === 'insert')

    await run()

    expectUntouched(change)
  })

  it.each(changes)('%s at the moment the run takes it: nobody is emailed', async (_label, change) => {
    let claims = 0
    changeSecondAt(change, ({ table, op, payload }) => {
      const isClaim = table === 'email_broadcasts' && op === 'update' && (payload as Row).status === 'sending' && 'started_at' in (payload as Row)
      return isClaim && ++claims === 2
    })

    await run()

    expectUntouched(change)
  })
})

describe('a broadcast the admin console cancelled', () => {
  /** The console stores the cancel in the filters too, because an old run can write over the status. */
  const cancelled = { userIds: [uuid(1)], sourceFilters: {}, cancelledAt: '2026-12-23T00:00:00.000Z' }

  it.each(['scheduled', 'sending'])('is not sent when its status says %s, and is left as it is', async (status) => {
    db.tables.email_broadcasts = [broadcast({ status, started_at: hoursAgo(1), recipient_filters: cancelled })]
    const before = structuredClone(stored())

    expect(await run()).toEqual({ processed: 0, errors: 0 })
    expect((await BroadcastService.executeBroadcastBatch(uuid(9_001))).status).toBe('cancelled')

    expect(queue()).toHaveLength(0)
    expect(stored()).toEqual(before)
  })

  it('is not reported as forgotten when it is old', async () => {
    db.tables.email_broadcasts = [broadcast({ scheduled_at: hoursAgo(100), recipient_filters: cancelled })]

    await run()

    expect(h.logSystemError).not.toHaveBeenCalled()
  })

  it('stops while people are being added, even when only the filters say so', async () => {
    db.tables.users = people(450)
    db.tables.email_broadcasts = [broadcast({ batch_size: 450 })]
    db.beforeQuery = ({ table, op }) => {
      if (table === 'email_queue' && op === 'insert') stored().recipient_filters = cancelled
    }

    await run()

    expect(queue().length).toBeGreaterThan(0)
    expect(queue().length).toBeLessThan(450)
    // The ones already added are dropped by the queue: see queue-broadcast-stop.test.ts.
    const added = queue().length
    await run()
    expect(queue()).toHaveLength(added)
  })

  it('cannot be edited, so what the console stored is not written over', async () => {
    db.tables.email_broadcasts = [broadcast({ status: 'draft', recipient_filters: cancelled })]

    expect(await BroadcastService.updateBroadcast(uuid(9_001), { recipient_filters: {} })).toMatchObject({ success: false })
    expect(stored().recipient_filters).toEqual(cancelled)
  })
})

it('a run never writes the audience of a broadcast', async () => {
  await run()

  const writes = db.log.filter((entry) => entry.table === 'email_broadcasts' && entry.op === 'update')
  expect(writes.length).toBeGreaterThan(0)
  for (const { payload } of writes) expect(payload).not.toHaveProperty('recipient_filters')
})

describe('when something cannot be read, the run stops and the next one carries on', () => {
  it.each(['email_suppressions', 'user_notification_preferences', 'users'])('%s', async (table) => {
    db.fail(table)

    expect(await run()).toEqual({ processed: 0, errors: 1 })
    expect(queue().filter((row) => row.status === 'pending')).toHaveLength(0)
    expect(['scheduled', 'sending']).toContain(stored().status)
    expect(logged('broadcast_run_failed')).toHaveLength(1)

    db.failures.clear()
    expect(await run()).toEqual({ processed: 1, errors: 0 })
    expect(stored().status).toBe('completed')
    expect(queue()).toHaveLength(3)
  })

  it('the email settings, so a pause is never missed', async () => {
    db.fail('system_settings')

    expect(await run()).toEqual({ processed: 0, errors: 1 })
    expect(queue()).toHaveLength(0)
    expect(stored().status).toBe('scheduled')
  })

  it('the list of broadcasts', async () => {
    db.fail('email_broadcasts', 'select')

    expect(await run()).toEqual({ processed: 0, errors: 1 })
    expect(logged('broadcast_run_failed')).toHaveLength(1)
  })

  it('does not finish while someone could not be added', async () => {
    db.fail('email_queue', 'insert')
    await run()
    expect(stored()).toMatchObject({ status: 'sending', sent_count: 0, failed_count: 0 })

    db.failures.clear()
    await run()
    expect(stored()).toMatchObject({ status: 'completed', sent_count: 3 })
  })
})

describe('broadcasts that cannot be sent say so', () => {
  it('refuses a custom template: nobody is emailed and one clear reason is logged', async () => {
    db.tables.email_broadcasts = [broadcast({ template_key: 'custom.spring_offer' })]

    await expect(BroadcastService.executeBroadcastBatch(uuid(9_001))).rejects.toBeInstanceOf(BroadcastRefusedError)
    expect(await run()).toEqual({ processed: 0, errors: 1 })

    expect(queue()).toHaveLength(0)
    expect(stored().status).toBe('failed')
    expect(logged('broadcast_refused')[0].message).toContain('custom.spring_offer')
  })

  it.each([
    ['all email is paused', { key: 'email_global_pause', value: { enabled: true } }],
    ['this email is switched off', { key: 'email_automations', value: { 'learning.weekly_recap': false } }],
  ])('pauses it when %s, so it does not go out by itself later', async (_label, setting) => {
    db.tables.system_settings = [setting]

    await run()
    expect(stored().status).toBe('paused')
    expect(queue()).toHaveLength(0)
    expect(logged('broadcast_paused')).toHaveLength(1)

    db.tables.system_settings = []
    await run()
    expect(queue()).toHaveLength(0)
  })
})
