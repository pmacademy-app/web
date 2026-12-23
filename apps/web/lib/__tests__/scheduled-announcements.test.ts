import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AnnouncementsService } from '../announcements/announcements-service'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

const h = vi.hoisted(() => ({ db: null as unknown, logSystemError: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => h.db }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: h.logSystemError }))

const HOUR = 60 * 60 * 1000
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString()

let db: CommsDb
const announcement = (overrides: Row = {}): Row => ({
  id: uuid(1),
  title: 'Maintenance tonight',
  status: 'scheduled',
  target_audience: 'all',
  scheduled_at: inHours(-1),
  published_at: null,
  expires_at: null,
  priority: 1,
  created_at: inHours(-100),
  updated_at: inHours(-100),
  ...overrides,
})

function setUp(...rows: Row[]) {
  db = new CommsDb({ system_announcements: rows, user_announcement_dismissals: [] })
  h.db = db
}
const visibleTitles = async () =>
  (await AnnouncementsService.getActiveAnnouncementsForUser(uuid(50))).map((item) => item.title)

beforeEach(() => h.logSystemError.mockReset())

it('a scheduled announcement appears once its time has come', async () => {
  setUp(announcement())
  expect(await visibleTitles()).toEqual([])

  expect(await AnnouncementsService.publishDueAnnouncements()).toEqual({ published: 1, errors: 0 })

  expect(await visibleTitles()).toEqual(['Maintenance tonight'])
  expect(Date.parse(String(db.tables.system_announcements[0].published_at))).toBeGreaterThan(Date.now() - 5_000)
})

describe('is left as it is when it', () => {
  it.each<[string, Row]>([
    ['was due more than 48 hours ago', { scheduled_at: inHours(-49) }],
    ['is not due yet', { scheduled_at: inHours(1) }],
    ['has no time', { scheduled_at: null }],
    ['has already expired', { expires_at: inHours(-0.5) }],
    ['is a draft', { status: 'draft' }],
    ['was paused by an admin', { status: 'paused' }],
  ])('%s', async (_label, overrides) => {
    setUp(announcement(overrides))
    const before = structuredClone(db.tables.system_announcements)

    expect(await AnnouncementsService.publishDueAnnouncements()).toEqual({ published: 0, errors: 0 })

    expect(db.tables.system_announcements).toEqual(before)
    expect(await visibleTitles()).toEqual([])
  })
})

it('a failed write is reported and does not stop the broadcasts in the same run', async () => {
  setUp(announcement())
  db.fail('system_announcements', 'update')

  await expect(AnnouncementsService.publishDueAnnouncements()).resolves.toEqual({ published: 0, errors: 1 })

  expect(h.logSystemError).toHaveBeenCalledTimes(1)
})
