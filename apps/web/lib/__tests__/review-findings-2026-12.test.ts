import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Review of 27 December 2026: a streak that climbed without new study days, and a capstone
// autosave that landed after the submit.

vi.mock('../xp/xp-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../xp/xp-service')>()),
  awardXp: vi.fn(async () => undefined),
  hasXpEvent: vi.fn(async () => true),
}))
vi.mock('../notifications/dispatcher', () => ({ globalNotificationDispatcher: { dispatch: vi.fn(async () => undefined) } }))
vi.mock('../notifications/events/connectors', () => ({ initializeNotificationConnectors: vi.fn() }))

import { saveDraftAction } from '../capstones/capstones-db'
import { topAndOwnRow } from '../leaderboard/leaderboard-db'
import { updateUserStreak } from '../streaks/streaks-db'
import { sendEmail } from '../email'
import { globalFeatureFlagService } from '../notifications/feature-flags/service'
import { SupabaseFake } from './helpers/supabase-fake'

describe('streak and timezone changes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Still 24 December in Los Angeles, already 25 December in UTC.
    vi.setSystemTime(new Date('2026-12-25T04:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('counts one study day once, however often the timezone changes', async () => {
    const fake = new SupabaseFake().seed('users', [
      { id: 'u-1', timezone: 'UTC', current_streak: 5, longest_streak: 5, streak_freezes_available: 0, last_streak_date: '2026-12-24' },
    ])
    const user = () => fake.getTableRows('users')[0]

    for (const timezone of ['UTC', 'America/Los_Angeles', 'UTC', 'America/Los_Angeles', 'UTC']) {
      user().timezone = timezone
      await updateUserStreak(fake as never, 'u-1')
    }

    expect(user()).toMatchObject({ current_streak: 6, last_streak_date: '2026-12-25' })
  })
})

describe('capstone autosave racing a submit', () => {
  it('refuses the late save and leaves the submitted capstone alone', async () => {
    const fake = new SupabaseFake().seed('capstone_submissions', [
      { id: 'c-1', user_id: 'u-1', module_slug: 'metrics', status: 'draft', content: 'old' },
    ])
    const from = fake.from.bind(fake)
    vi.spyOn(fake, 'from').mockImplementation((table) => {
      const builder = from(table)
      const update = builder.update.bind(builder)
      // The submit lands between the autosave's read and its write.
      builder.update = (values) => {
        const rows = fake.getTableRows('capstone_submissions')
        rows[0] = { ...rows[0], status: 'submitted', content: 'final' }
        return update(values)
      }
      // The shared fake returns every updated row; PostgREST returns one or null here.
      const maybeSingle = builder.maybeSingle.bind(builder)
      builder.maybeSingle = () => {
        maybeSingle()
        const execute = builder.execute.bind(builder)
        builder.execute = async () => {
          const result = await execute()
          return Array.isArray(result.data) ? { ...result, data: result.data[0] ?? null } : result
        }
        return builder
      }
      return builder
    })

    await expect(saveDraftAction(fake as never, 'u-1', 'metrics', 'late autosave')).rejects.toMatchObject({ status: 409, code: 'INVALID_STATE' })
    expect(fake.getTableRows('capstone_submissions')[0]).toMatchObject({ status: 'submitted', content: 'final' })
  })
})

describe('direct email and the EMAIL_ENABLED switch', () => {
  it('reads the saved switch, so a server that has just started also stops', async () => {
    vi.spyOn(globalFeatureFlagService, 'isEnabled').mockReturnValue(true)
    vi.spyOn(globalFeatureFlagService, 'isEnabledAsync').mockResolvedValue(false)

    const result = await sendEmail({ to: 'learner@example.com', subject: 'Test', html: '<p>Hi</p>', text: 'Hi' })

    expect(result).toMatchObject({ success: false, statusCode: 503 })
  })
})

describe('leaderboard', () => {
  it('sends the top rows and the learner, not everyone', () => {
    const all = Array.from({ length: 300 }, (_, i) => ({ rank: i + 1, isCurrentUser: i === 199 }))
    const shown = topAndOwnRow(all as never)
    expect(shown.map((e) => e.rank)).toEqual([...Array.from({ length: 50 }, (_, i) => i + 1), 200])

    for (const file of ['app/(app)/leaderboard/page.tsx', 'app/api/leaderboard/route.ts']) {
      expect(readFileSync(join(__dirname, '../..', file), 'utf8')).toMatch(/topAndOwnRow\((payload\.)?entries\)/)
    }
  })
})
