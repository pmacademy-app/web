import { beforeEach, describe, expect, it, vi } from 'vitest'

import { InAppManagerService } from '../broadcasts/in-app-manager-service'
import { globalFeatureFlagService } from '../notifications/feature-flags/service'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

/**
 * The scheduled run writes to every learner's inbox by itself. It must reach everybody it was
 * meant for exactly once, never send something old, and stop when an admin cancels.
 */
const h = vi.hoisted(() => ({ db: null as unknown, logSystemError: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: h.logSystemError, logErrorReport: vi.fn() }))

const HOUR = 60 * 60 * 1000
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString()
const ID = uuid(9_001)

let db: CommsDb

const people = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: uuid(index + 1),
    email: `person${index + 1}@example.com`,
    name: `Person ${index + 1}`,
    created_at: '2026-01-01T00:00:00.000Z',
  }))

const broadcast = (overrides: Row = {}): Row => ({
  id: ID,
  title: 'New lessons',
  body: 'Three new lessons are ready.',
  category: 'announcement',
  priority: 5,
  audience: 'all',
  recipient_filters: {},
  status: 'scheduled',
  scheduled_at: hoursAgo(1),
  sent_at: null,
  total_targeted: 0,
  total_delivered: 0,
  total_read: 0,
  created_at: hoursAgo(2),
  updated_at: hoursAgo(2),
  ...overrides,
})

const stored = (id: unknown = ID) => db.tables.in_app_broadcasts.find((row) => row.id === id)!
const inbox = () => db.tables.in_app_notifications
const run = () => InAppManagerService.processScheduledInAppBroadcasts()
const logged = (operation: string) =>
  h.logSystemError.mock.calls.map(([entry]) => entry).filter((entry) => entry.operation.startsWith(operation))
const setFlag = (enabled: boolean) =>
  vi.spyOn(globalFeatureFlagService, 'isEnabledAsync').mockResolvedValue(enabled)

beforeEach(() => {
  vi.restoreAllMocks()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test')
  setFlag(true)
  db = new CommsDb({
    users: people(3),
    in_app_notifications: [],
    in_app_broadcasts: [broadcast()],
    system_errors: [],
    user_notification_preferences: [],
  })
  h.db = db
  h.logSystemError.mockReset().mockImplementation(async (entry) => {
    db.tables.system_errors.push({ operation: entry.operation, details: entry.details, timestamp: new Date().toISOString() })
    return 'incident'
  })
})

describe('old notifications are never sent', () => {
  it.each<[string, Row]>([
    ['scheduled more than 48 hours ago', { scheduled_at: hoursAgo(49) }],
    ['half sent more than 48 hours ago', { status: 'sending', scheduled_at: hoursAgo(49) }],
    ['started by hand and never finished', { status: 'sending', scheduled_at: null }],
  ])('%s: nobody gets it and the row is left as it is', async (_label, overrides) => {
    db.tables.in_app_broadcasts = [broadcast(overrides)]
    const before = structuredClone(stored())

    expect(await run()).toEqual({ processed: 0, errors: [] })

    expect(inbox()).toHaveLength(0)
    expect(stored()).toEqual(before)
  })

  it('raises one incident for them, once, and they do not hold up the ones that are due', async () => {
    db.tables.in_app_broadcasts = [
      ...Array.from({ length: 12 }, (_, index) => broadcast({ id: uuid(8_000 + index), scheduled_at: hoursAgo(100 + index) })),
      broadcast(),
    ]

    await run()
    await run()

    expect(stored().status).toBe('completed')
    expect(logged('in_app_broadcast_too_old')).toHaveLength(1)
    expect(logged('in_app_broadcast_too_old')[0].details.broadcastIds).toHaveLength(12)
  })
})

describe('a due notification', () => {
  it('reaches everybody, past the old limit of 200, and is then complete', async () => {
    db.tables.users = people(1_230)

    expect(await run()).toEqual({ processed: 1, errors: [] })

    expect(new Set(inbox().map((row) => row.user_id)).size).toBe(1_230)
    expect(inbox()).toHaveLength(1_230)
    expect(stored()).toMatchObject({ status: 'completed', total_targeted: 1_230, total_delivered: 1_230 })
  })

  it('reaches every member of a large cohort', async () => {
    db.tables.in_app_broadcasts = [broadcast({ audience: 'cohort', target_cohort_id: 'c-1' })]
    db.tables.cohort_members = Array.from({ length: 1_100 }, (_, index) => ({ cohort_id: 'c-1', user_id: uuid(index + 1) }))

    await run()

    expect(inbox()).toHaveLength(1_100)
  })

  it('continues where an interrupted run stopped, without a second copy for anyone', async () => {
    db.tables.in_app_broadcasts = [broadcast({ status: 'sending' })]
    db.tables.in_app_notifications = [{ id: uuid(1), user_id: uuid(1), idempotency_key: `inapp-${ID}-${uuid(1)}` }]

    await run()

    expect(inbox().map((row) => row.user_id).sort()).toEqual([uuid(1), uuid(2), uuid(3)])
    expect(stored()).toMatchObject({ status: 'completed', total_delivered: 3 })
  })

  it('stays open when somebody could not be reached, and the next run finishes it', async () => {
    let refused = 0
    db.beforeQuery = ({ table, op, payload }) => {
      const isSecondPerson = table === 'in_app_notifications' && op === 'insert' && (payload as Row).user_id === uuid(2)
      if (isSecondPerson && refused++ === 0) throw new Error('connection lost')
    }

    await run()
    expect(stored()).toMatchObject({ status: 'sending', total_delivered: 2, sent_at: null })

    await run()
    expect(stored()).toMatchObject({ status: 'completed', total_delivered: 3 })
    expect(inbox()).toHaveLength(3)
  })

  it('leaves out people who switched these notifications off, and still completes', async () => {
    db.tables.in_app_broadcasts = [broadcast({ category: 'learning' })]
    db.tables.user_notification_preferences = [
      { user_id: uuid(2), all_in_app: false, all_email: true },
    ]

    await run()

    expect(inbox().map((row) => row.user_id)).toEqual([uuid(1), uuid(3)])
    expect(stored()).toMatchObject({ status: 'completed', total_targeted: 3, total_delivered: 2 })
  })
})

describe('when the database cannot answer', () => {
  it.each(['users', 'user_notification_preferences'])('a failed read of %s sends nothing and is tried again', async (table) => {
    db.fail(table)
    const result = await run()
    expect(result.processed).toBe(0)
    expect(result.errors).toHaveLength(1)
    expect(inbox()).toHaveLength(0)
    expect(['scheduled', 'sending']).toContain(stored().status)

    db.failures.clear()
    expect(await run()).toEqual({ processed: 1, errors: [] })
    expect(inbox()).toHaveLength(3)
  })
})

describe('a cancel holds', () => {
  it('while it is being sent: the rest get nothing and it stays cancelled', async () => {
    db.tables.users = people(300)
    db.beforeQuery = ({ table, op }) => {
      if (table === 'in_app_notifications' && op === 'insert') stored().status = 'cancelled'
    }

    await run()

    expect(stored().status).toBe('cancelled')
    expect(inbox().length).toBeGreaterThan(0)
    expect(inbox().length).toBeLessThanOrEqual(50)
    expect(stored().total_delivered).toBe(inbox().length)
  })

  it('at the moment it starts: nobody gets it', async () => {
    db.beforeQuery = ({ table, op }) => {
      if (table === 'users' && op === 'select') stored().status = 'cancelled'
    }

    await run()

    expect(inbox()).toHaveLength(0)
    expect(stored().status).toBe('cancelled')
  })
})

describe('one that an admin takes back while another one is being written', () => {
  const SECOND = uuid(9_002)
  const changes: Array<[string, Row]> = [
    ['moved back to draft', { status: 'draft', scheduled_at: null }],
    ['moved back to draft with its time kept', { status: 'draft' }],
    ['moved to tomorrow', { scheduled_at: hoursAgo(-24) }],
    ['paused', { status: 'paused' }],
    ['cancelled', { status: 'cancelled', scheduled_at: null }],
  ]
  /** Changes the second one at the first query that matches, as an admin would in between. */
  const changeSecondAt = (change: Row, isMoment: (query: { table: string; op: string; payload: unknown }) => boolean) => {
    let isChanged = false
    db.beforeQuery = (query) => {
      if (isChanged || !isMoment(query)) return
      isChanged = true
      Object.assign(stored(SECOND), change)
    }
  }
  const expectUntouched = (change: Row) => {
    expect(inbox().filter((row) => String(row.idempotency_key).includes(SECOND))).toHaveLength(0)
    expect(stored(SECOND)).toMatchObject({ status: 'scheduled', total_targeted: 0, ...change })
    expect(stored().status).toBe('completed')
    // A decision of an admin is not an incident.
    expect(h.logSystemError).not.toHaveBeenCalled()
  }

  beforeEach(() => {
    db.tables.in_app_broadcasts = [broadcast({ scheduled_at: hoursAgo(2) }), broadcast({ id: SECOND })]
  })

  it.each(changes)('%s: nobody gets it', async (_label, change) => {
    changeSecondAt(change, ({ table, op }) => table === 'in_app_notifications' && op === 'insert')

    await run()

    expectUntouched(change)
  })

  it.each(changes)('%s at the moment the run takes it: nobody gets it', async (_label, change) => {
    let claims = 0
    changeSecondAt(change, ({ table, op, payload }) => {
      const isClaim = table === 'in_app_broadcasts' && op === 'update' && (payload as Row).status === 'sending'
      return isClaim && ++claims === 2
    })

    await run()

    expectUntouched(change)
  })

  it('stays in draft when in-app notifications are switched off', async () => {
    setFlag(false)
    changeSecondAt({ status: 'draft' }, ({ table, op }) => table === 'in_app_broadcasts' && op === 'update')

    await run()

    expect(stored(SECOND).status).toBe('draft')
  })
})

it('a draft can still be sent by hand', async () => {
  db.tables.in_app_broadcasts = [broadcast({ status: 'draft', scheduled_at: null })]

  expect(await InAppManagerService.executeBroadcast(ID)).toMatchObject({ success: true, delivered: 3 })
  expect(stored().status).toBe('completed')
})

it('is paused, not completed, when in-app notifications are switched off', async () => {
  setFlag(false)
  await run()
  expect(stored().status).toBe('paused')
  expect(inbox()).toHaveLength(0)

  // Switching them on again must not send it by itself.
  setFlag(true)
  await run()
  expect(inbox()).toHaveLength(0)
})

it('the list stores the read count it shows', async () => {
  db.tables.in_app_broadcasts = [broadcast({ status: 'completed', total_delivered: 1 })]
  db.tables.in_app_notifications = [
    { id: uuid(1), user_id: uuid(1), idempotency_key: `inapp-${ID}-${uuid(1)}`, is_read: true },
  ]

  await InAppManagerService.listBroadcasts()

  expect(stored().total_read).toBe(1)
})
