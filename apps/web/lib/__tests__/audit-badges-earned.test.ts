/**
 * Audit 2026-12: a badge is earned only when a user_badges row is stored. "Public Craftsman" needs
 * a public portfolio with a saved username, "Comeback Kid" a freeze that was really used.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'

const mocks = vi.hoisted(() => ({ db: null as unknown, dispatch: vi.fn() }))

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createServiceRoleClient: () => mocks.db,
}))
vi.mock('@/lib/notifications/dispatcher', () => ({ globalNotificationDispatcher: { dispatch: mocks.dispatch } }))
vi.mock('@/lib/notifications/events/connectors', () => ({ initializeNotificationConnectors: vi.fn() }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: () => unknown) => fn }))
vi.mock('@/lib/monitoring/logger', () => ({ logSystemError: vi.fn() }))
vi.mock('@/lib/xp/xp-service', () => ({ awardXp: vi.fn(), hasXpEvent: vi.fn().mockResolvedValue(true) }))

import { BADGE_DEFINITIONS } from '@/config/badges'
import { evaluateAndAwardBadges, getEarnedBadgeKeys, getUserBadgesData } from '@/lib/badges/badges-db'
import { updateUserStreak } from '@/lib/streaks/streaks-db'
import { MS_PER_DAY } from '@/lib/time'

const USER = 'user-1'

function seedDb(user: Record<string, unknown> = {}): SupabaseFake {
  const db = new SupabaseFake()
  db.seed('users', [
    {
      id: USER,
      email: 'learner@example.com',
      name: 'Learner',
      username: null,
      timezone: 'UTC',
      level: 1,
      total_xp: 0,
      current_streak: 0,
      longest_streak: 0,
      streak_freezes_available: 0,
      last_streak_date: null,
      is_portfolio_public: true,
      ...user,
    },
  ])
  db.seed('badges', BADGE_DEFINITIONS.map((b) => ({ id: `badge-${b.key}`, key: b.key })))
  mocks.db = db
  return db
}

const client = (db: SupabaseFake) => db as unknown as SupabaseClient<Database>
const held = (db: SupabaseFake) => db.getTableRows('user_badges').map((row) => row.badge_id)
const daysAgo = (n: number) => new Date(Date.now() - n * MS_PER_DAY).toISOString().slice(0, 10)

beforeEach(() => mocks.dispatch.mockReset().mockResolvedValue({ dispatched: true }))

describe('a badge is shown as earned only when it is stored', () => {
  it('shows nothing earned to a learner with no rows, even when the numbers reach the goal', async () => {
    const db = seedDb({ username: 'learner', streak_freezes_available: 2, total_xp: 1500 })

    const data = await getUserBadgesData(client(db), USER)

    expect(data.totalEarned).toBe(0)
    expect(data.recentBadge).toBeNull()
    expect(data.allBadges.find((b) => b.definition.key === 'streak_comeback')?.currentValue).toBe(0)
  })

  it('keeps showing a stored badge, and lists its key for the public portfolio', async () => {
    const db = seedDb()
    db.seed('user_badges', [{ user_id: USER, badge_id: 'badge-portfolio_published', earned_at: '2026-10-01T00:00:00Z' }])

    expect((await getUserBadgesData(client(db), USER)).totalEarned).toBe(1)
    expect(await getEarnedBadgeKeys(client(db), USER)).toEqual(['portfolio_published'])
  })
})

describe('Public Craftsman', () => {
  it('is not awarded for the public default without a username', async () => {
    const db = seedDb()
    await evaluateAndAwardBadges(client(db), USER)
    expect(held(db)).not.toContain('badge-portfolio_published')
  })

  it('is not awarded to a private portfolio', async () => {
    const db = seedDb({ username: 'learner', is_portfolio_public: false })
    await evaluateAndAwardBadges(client(db), USER)
    expect(held(db)).not.toContain('badge-portfolio_published')
  })

  it('is awarded once for a public portfolio with a saved username', async () => {
    const db = seedDb({ username: 'learner' })
    await evaluateAndAwardBadges(client(db), USER)
    await evaluateAndAwardBadges(client(db), USER)
    expect(held(db)).toEqual(['badge-portfolio_published'])
  })
})

describe('Comeback Kid', () => {
  it('is not awarded for holding a freeze', async () => {
    const db = seedDb({ streak_freezes_available: 2 })
    await evaluateAndAwardBadges(client(db), USER)
    expect(held(db)).toEqual([])
  })

  it('is awarded when the streak update uses a freeze, and only once', async () => {
    const db = seedDb({ current_streak: 4, longest_streak: 4, streak_freezes_available: 1, last_streak_date: daysAgo(2) })

    await updateUserStreak(client(db), USER)
    await updateUserStreak(client(db), USER)

    expect(held(db)).toEqual(['badge-streak_comeback'])
  })

  it('is not awarded on an ordinary next day', async () => {
    const db = seedDb({ current_streak: 4, longest_streak: 4, streak_freezes_available: 1, last_streak_date: daysAgo(1) })
    await updateUserStreak(client(db), USER)
    expect(held(db)).toEqual([])
  })
})
