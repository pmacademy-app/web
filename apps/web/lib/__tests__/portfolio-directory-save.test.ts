/** Saving the learners page switch, and how fast the public list must drop someone. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ purge: vi.fn(), update: vi.fn() }))

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))
vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: vi.fn() }))
vi.mock('@/lib/leaderboard/leaderboard-db', () => ({ invalidateLeaderboardCache: h.purge }))
vi.mock('@/lib/og/revalidate-capstone-cards', () => ({ revalidateCapstoneOgCards: vi.fn(), revalidatePortfolioOgCard: vi.fn() }))
vi.mock('@/lib/badges/evaluate-after-xp', () => ({ evaluateBadgesAfterXp: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => ({}) }))
vi.mock('@/lib/auth', () => ({ getLearnerDbForRequest: vi.fn() }))
vi.mock('@/lib/api/actor', () => ({ requireUserId: () => 'u1' }))
vi.mock('@/lib/api/with-route', () => ({
  RouteError: class extends Error {},
  withRoute: (_options: unknown, handler: unknown) => handler,
}))
vi.mock('@/lib/portfolio/portfolio-db', () => ({
  updatePortfolioSettings: h.update,
  getPortfolioSettings: vi.fn(),
  getLearnerSubmittedCapstones: vi.fn(),
  PortfolioValidationError: class extends Error {},
}))

import { POST } from '@/app/api/settings/portfolio/route'

const save = async (settings: object, previousUsername = 'ada') => {
  h.update.mockResolvedValue({ success: true, previousUsername, settings: { username: 'ada', ...settings } })
  await (POST as unknown as (ctx: object) => Promise<Response>)({ actor: {}, body: {} })
  return h.purge.mock.calls[0][0]
}

beforeEach(() => {
  h.purge.mockReset()
})

describe('portfolio save and the public learner list', () => {
  it('refreshes in the background for someone who stays listed', async () => {
    expect(await save({ isPortfolioPublic: true, showInDirectory: true })).toBe('max')
  })

  it.each([
    ['switched off', { isPortfolioPublic: true, showInDirectory: false }, 'ada'],
    ['made private', { isPortfolioPublic: false, showInDirectory: true }, 'ada'],
    ['renamed', { isPortfolioPublic: true, showInDirectory: true }, 'old-name'],
  ])('drops the old list at once when %s', async (_label, settings, previous) => {
    expect(await save(settings, previous)).toEqual({ expire: 0 })
  })
})
