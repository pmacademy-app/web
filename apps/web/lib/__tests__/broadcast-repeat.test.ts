import { beforeEach, describe, expect, it, vi } from 'vitest'

import { nextOccurrence } from '../broadcasts/broadcast-state'
import { BroadcastService } from '../broadcasts/broadcast-service'
import { globalFeatureFlagService } from '../notifications/feature-flags/service'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

/** Campaigns written in the admin console, and broadcasts that repeat. Only the database is a fake. */
const h = vi.hoisted(() => ({ db: null as unknown, logSystemError: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: h.logSystemError, logErrorReport: vi.fn() }))
vi.mock('@/lib/notifications/queue/processor', async (original) => ({
  ...(await original<typeof import('@/lib/notifications/queue/processor')>()),
  processEmailQueue: vi.fn(async () => ({ processed: 0 })),
}))

const content = { subject: 'What is new', heading: 'Three new lessons', message: 'Hello.', buttonUrl: 'https://prodily.app/academy' }
const scheduledAt = new Date(Date.now() - 60 * 60 * 1000).toISOString()
const weekLater = new Date(Date.parse(scheduledAt) + 7 * 24 * 60 * 60 * 1000).toISOString()

let db: CommsDb
function seed(recipient_filters: Row, over: Row = {}) {
  db = new CommsDb({
    users: [1, 2].map((n) => ({ id: uuid(n), email: `person${n}@example.com`, name: `Person ${n}`, level: n })),
    email_queue: [],
    system_errors: [],
    email_broadcasts: [
      {
        id: uuid(9_001),
        name: 'News',
        description: null,
        template_key: 'marketing.campaign',
        batch_size: 100,
        status: 'scheduled',
        scheduled_at: scheduledAt,
        started_at: null,
        sent_count: 0,
        failed_count: 0,
        skipped_count: 0,
        total_recipients: null,
        last_batch_index: 0,
        created_by: 'admin-1',
        recipient_filters,
        ...over,
      },
    ],
  })
  h.db = db
}
const broadcasts = () => db.tables.email_broadcasts
const run = () => BroadcastService.processScheduledBroadcasts()

beforeEach(async () => {
  vi.clearAllMocks()
  seed({})
  await globalFeatureFlagService.ensureHydrated(true)
})

describe('a campaign', () => {
  it('goes out with the text the admin wrote', async () => {
    seed({ userIds: [uuid(1)], sourceFilters: {}, content })
    await run()
    expect(db.tables.email_queue).toHaveLength(1)
    expect(db.tables.email_queue[0].template_variables).toMatchObject({ ...content, userName: 'Person 1' })
    expect(broadcasts()).toHaveLength(1)
  })

  it('is refused without its text', async () => {
    seed({ userIds: [uuid(1)], sourceFilters: {}, content: { subject: 'Only a subject' } })
    await run()
    expect(db.tables.email_queue).toHaveLength(0)
    expect(broadcasts()[0].status).toBe('failed')
  })
})

describe('a repeating broadcast', () => {
  it('adds the next one, once, with the text and with the audience as filters', async () => {
    seed({ userIds: [uuid(1)], sourceFilters: { minLevel: 2 }, content, repeat: 'weekly' })
    await run()
    await run()
    expect(broadcasts()).toHaveLength(2)
    expect(broadcasts()[0].status).toBe('completed')
    expect(broadcasts()[1]).toMatchObject({
      name: 'News',
      status: 'scheduled',
      scheduled_at: weekLater,
      recipient_filters: { minLevel: 2, sourceFilters: { minLevel: 2 }, content, repeat: 'weekly' },
    })
    expect(broadcasts()[1].recipient_filters).not.toHaveProperty('userIds')
  })

  it.each([
    ['cancelled', { userIds: [uuid(1)], sourceFilters: {}, content, repeat: 'weekly', cancelledAt: scheduledAt }],
    ['missing its filters', { userIds: [uuid(1)], content, repeat: 'weekly' }],
    ['not repeating', { userIds: [uuid(1)], sourceFilters: {}, content }],
  ])('adds nothing when it is %s', async (_why, filters) => {
    seed(filters)
    await run()
    expect(broadcasts()).toHaveLength(1)
  })

  it('reports a next one that could not be added', async () => {
    seed({ userIds: [uuid(1)], sourceFilters: {}, content, repeat: 'monthly' })
    db.fail('email_broadcasts', 'insert')
    await run()
    expect(broadcasts()[0].status).toBe('completed')
    expect(h.logSystemError.mock.calls.map(([entry]) => entry.operation)).toContain('broadcast_repeat_failed')
  })

  it.each([
    ['2027-01-31T04:00:00.000Z', 'monthly', '2027-02-28T04:00:00.000Z'],
    ['2026-12-15T04:00:00.000Z', 'monthly', '2027-01-15T04:00:00.000Z'],
    ['2026-12-28T04:00:00.000Z', 'weekly', '2027-01-04T04:00:00.000Z'],
  ] as const)('%s %s is followed by %s', (from, repeat, to) => {
    expect(nextOccurrence(from, repeat)).toBe(to)
  })
})
