/**
 * Audit 2026-12: adding a friend twice, "+XP to next rank", friend ranks that changed on reload
 * and portfolio links that led nowhere.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'

vi.mock('next/cache', () => ({ unstable_cache: (fn: () => unknown) => fn, revalidateTag: vi.fn() }))

import { calculateRankings, calculateWeekStart, type RawLeaderboardUserMetric } from '@/lib/leaderboard/leaderboard'
import { addFriend, getFriendLeaderboard, getWeeklyLeaderboard } from '@/lib/leaderboard/leaderboard-db'

const metric = (userId: string, over: Partial<RawLeaderboardUserMetric> = {}): RawLeaderboardUserMetric => ({
  userId,
  username: userId,
  name: userId,
  avatarUrl: null,
  levelTitle: 'PM',
  level: 1,
  daysStudied: 2,
  lessonsCompleted: 2,
  xpEarned: 100,
  currentStreak: 1,
  ...over,
})

describe('adding the same friend twice', () => {
  it('answers kindly when the database reports the unique violation as an object', async () => {
    const db = new SupabaseFake()
    db.seed('users', [{ id: 'bob-id', username: 'bob' }])
    db.forceError('user_friends', Object.assign(new Error('duplicate key value'), { code: '23505' }))

    await expect(addFriend(db as unknown as SupabaseClient<Database>, 'alice-id', 'bob')).resolves.toEqual({
      success: true,
      message: '@bob is already on your friends list.',
    })
  })
})

describe('XP gap to the rank above', () => {
  it('is the real difference when XP is what separates two learners', () => {
    const ranked = calculateRankings([metric('a', { xpEarned: 500 }), metric('b', { xpEarned: 450 })])
    expect(ranked[1].pointsToNextRank).toBe(50)
  })

  it('is not shown when days or lessons separate them, or the XP is level', () => {
    expect(calculateRankings([metric('a', { daysStudied: 3, xpEarned: 10 }), metric('b')])[1].pointsToNextRank).toBeNull()
    expect(calculateRankings([metric('a', { lessonsCompleted: 3 }), metric('b', { xpEarned: 20 })])[1].pointsToNextRank).toBeNull()
    expect(calculateRankings([metric('a', { currentStreak: 4 }), metric('b')])[1].pointsToNextRank).toBeNull()
  })
})

describe('the board for one viewer', () => {
  const userRow = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    username: id,
    name: id,
    avatar_url: null,
    total_xp: 100,
    current_streak: 0,
    level: 1,
    is_portfolio_public: true,
    ...over,
  })
  let db: SupabaseFake
  const client = () => db as unknown as SupabaseClient<Database>

  beforeEach(() => {
    db = new SupabaseFake()
    db.seed('users', [
      userRow('me'),
      userRow('friend'),
      userRow('stranger'),
      userRow('private', { is_portfolio_public: false }),
      userRow('noname', { username: null }),
    ])
    // The shared fake has no `or`, which the friend edge read uses.
    const from = db.from.bind(db)
    vi.spyOn(db, 'from').mockImplementation(((table: string) =>
      table === 'user_friends'
        ? { select: () => ({ or: async () => ({ data: [{ user_id: 'me', friend_id: 'friend' }] }) }) }
        : from(table)) as typeof db.from)
    const at = `${calculateWeekStart()}T10:00:00Z`
    db.seed('xp_events', [
      { user_id: 'stranger', xp_amount: 30, created_at: at },
      { user_id: 'friend', xp_amount: 20, created_at: at },
      { user_id: 'me', xp_amount: 10, created_at: at },
    ])
  })

  it('ranks friends among friends, on first load and on refetch alike', async () => {
    const board = await getWeeklyLeaderboard(client(), 'me')
    const first = await getFriendLeaderboard(client(), 'me', board.entries)
    const refetch = await getFriendLeaderboard(client(), 'me')

    expect(first.map((e) => [e.userId, e.rank])).toEqual([['friend', 1], ['me', 2]])
    expect(refetch).toEqual(first)
    expect(first[1].pointsToNextRank).toBe(10)
  })

  it('marks a portfolio link only for a public portfolio with a username', async () => {
    const { entries } = await getWeeklyLeaderboard(client(), 'me')
    const linked = entries.filter((e) => e.hasPortfolio).map((e) => e.userId)
    expect(linked.sort()).toEqual(['friend', 'me', 'stranger'])
  })
})
