import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/xp/xp-service', () => ({ awardXp: vi.fn(), hasXpEvent: vi.fn(async () => true) }))
vi.mock('@/lib/xp/xp', () => ({ getRuntimeXpValues: vi.fn(async () => ({ DAILY_STREAK_BASE: 5 })) }))

import { updateUserStreak } from '@/lib/streaks/streaks-db'

afterEach(() => vi.useRealTimers())

describe('a learner with no streak date yet', () => {
  it('starts at day 1 even though the activity already earned XP today', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'))
    const update = vi.fn()
    const chain = (table: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'is', 'order', 'limit']) q[m] = () => q
      q.single = async () => ({
        data: { timezone: 'UTC', current_streak: 0, longest_streak: 0, streak_freezes_available: 0, last_streak_date: null },
        error: null,
      })
      q.maybeSingle = async () => ({ data: table === 'xp_events' ? { created_at: '2026-12-26T09:59:59Z' } : null, error: null })
      q.update = (row: unknown) => {
        update(row)
        return q
      }
      q.then = (resolve: (v: unknown) => void) => resolve({ data: [{ id: 'u1' }], error: null })
      return q
    }

    await updateUserStreak({ from: chain } as never, 'u1')

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ current_streak: 1, last_streak_date: '2026-12-26' }))
  })
})
