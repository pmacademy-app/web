import { beforeEach, describe, expect, it } from 'vitest'

import type { createServiceRoleClient } from '../supabase'
import { applyUserFilters, queryUserIds } from '../broadcasts/user-filter-query'
import { CommsDb, uuid, type Row } from './helpers/comms-db-fake'

/**
 * Who a broadcast reaches. The database fake stops at 1,000 rows and refuses long `.in()` lists,
 * as PostgREST does, because both used to drop people from the lists that protect them.
 */
type Client = ReturnType<typeof createServiceRoleClient>

let db: CommsDb
const client = () => db as unknown as Client

const people = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: uuid(index + 1),
    email: `person${index + 1}@example.com`,
    created_at: '2026-01-01T00:00:00.000Z',
  }))

beforeEach(() => {
  db = new CommsDb({ users: people(3) })
})

describe('everyone who should be reached is reached', () => {
  it('returns more than 200 people, and more than 1,000', async () => {
    db.tables.users = people(2_345)

    const { userIds, total } = await queryUserIds({}, client())

    expect(total).toBe(2_345)
    expect(new Set(userIds).size).toBe(2_345)
  })

  it('returns a batch of the size that was asked for', async () => {
    db.tables.users = people(700)

    const batch = await applyUserFilters({}, { page: 1, pageSize: 500, supabaseClient: client() })

    expect(batch.userIds).toHaveLength(500)
    expect(batch.total).toBe(700)
    expect((await applyUserFilters({}, { page: 1, pageSize: 3, supabaseClient: client() })).userIds).toHaveLength(3)
  })

  it('reaches a long list of named people', async () => {
    db.tables.users = people(450)
    const named = people(450).slice(0, 400).map((person) => String(person.id))

    expect((await queryUserIds({ userIds: named }, client())).total).toBe(400)
  })

  it('counts graduates with either name of the completion badge', async () => {
    db.tables.badges = [
      { id: 'old', key: 'cpo_completion' },
      { id: 'new', key: 'pm_academy_graduate' },
      { id: 'other', key: 'first_lesson' },
    ]
    db.tables.user_badges = [
      { user_id: uuid(1), badge_id: 'old' },
      { user_id: uuid(2), badge_id: 'new' },
      { user_id: uuid(3), badge_id: 'other' },
    ]

    expect((await queryUserIds({ progress: 'completed' }, client())).userIds.sort()).toEqual([uuid(1), uuid(2)])
  })
})

describe('nobody who should be left out is reached', () => {
  it('treats an empty list of named people as nobody', async () => {
    expect((await queryUserIds({ userIds: [] }, client())).userIds).toEqual([])
  })

  it('leaves out an unsubscribed address past the first 1,000 suppressions', async () => {
    db.tables.email_suppressions = [
      ...Array.from({ length: 1_200 }, (_, index) => ({ id: uuid(index + 1), email: `gone${index}@example.com` })),
      { id: uuid(5_000), email: ' Person2@Example.com ' },
    ]

    expect((await queryUserIds({}, client())).userIds.sort()).toEqual([uuid(1), uuid(3)])
  })

  it('leaves out a person past the first 1,000 learners who unsubscribed', async () => {
    db.tables.users = people(1_500)
    db.tables.email_suppressions = [{ id: uuid(1), email: 'person1400@example.com' }]

    const { userIds } = await queryUserIds({}, client())

    expect(userIds).toHaveLength(1_499)
    expect(userIds).not.toContain(uuid(1_400))
  })

  it('does not pick anyone the broadcast has already dealt with, whatever came of it', async () => {
    db.tables.users = people(9)
    db.tables.email_queue = [
      'delivered', 'pending', 'processing', 'retrying', 'skipped', 'suppressed', 'failed', 'dead_letter',
    ].map((status, index) => ({ id: uuid(index + 1), user_id: uuid(index + 1), broadcast_id: 'b1', status }))

    expect((await queryUserIds({ excludeBroadcastId: 'b1' }, client())).userIds).toEqual([uuid(9)])
  })
})

describe('a failed read stops the send', () => {
  const failures: Array<[string, Parameters<typeof queryUserIds>[0]]> = [
    ['email_suppressions', {}],
    ['users', {}],
    ['email_queue', { excludeBroadcastId: 'b1' }],
    ['email_queue', { excludeIfReceivedTemplate: 'learning.weekly_recap' }],
    ['user_notification_preferences', { marketingEmailOptIn: true }],
    ['user_lesson_progress', { progress: 'none' }],
    ['badges', { progress: 'started' }],
    ['xp_events', { activeLastDays: 7 }],
  ]

  it.each(failures)('when %s cannot be read', async (table, filters) => {
    db.fail(table)

    await expect(queryUserIds(filters, client())).rejects.toThrow(`${table} is unavailable`)
  })

  it('when the sign-in service cannot say who is verified', async () => {
    db.authFails = true

    await expect(queryUserIds({ verification: 'unverified' }, client())).rejects.toThrow('auth is unavailable')
  })

  it.each([{ joinedFrom: '12/01/2026' }, { joinedTo: '2026-02-31' }, { activeFrom: 'yesterday' }])(
    'when a stored date is not a date: %o',
    async (filters) => {
      await expect(queryUserIds(filters, client())).rejects.toThrow('is not a valid date')
    }
  )
})
