/**
 * The public learner list: who is on it, in what order, and that it fails closed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  probeError: null as { code: string; message: string } | null,
  pageError: null as { message: string } | null,
  tables: {} as Record<string, unknown[]>,
  filters: [] as [string, string, unknown][],
  // How long each cached read may be kept. Next keeps a page for the shortest of these.
  keptFor: [] as number[],
}))

vi.mock('next/cache', () => ({
  unstable_cache: (fn: () => unknown, _key: string[], options: { revalidate: number }) => {
    h.keptFor.push(options.revalidate)
    return fn
  },
  revalidateTag: vi.fn(), revalidatePath: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({
  createServiceRoleClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        order: () => query,
        eq: (column: string, value: unknown) => {
          h.filters.push([table, column, value])
          return query
        },
        not: () => query,
        limit: async () => ({ data: [], error: h.probeError }),
        range: async () => ({ data: h.tables[table] ?? [], error: h.pageError }),
      }
      return query
    },
  }),
}))

import { getDirectoryLearners, rankDirectoryLearners, type DirectoryUserRow } from '@/lib/portfolio/learner-directory'

const user = (id: string, total_xp: number, extra: Partial<DirectoryUserRow> = {}): DirectoryUserRow => ({
  id,
  username: id,
  name: id.toUpperCase(),
  avatar_url: null,
  total_xp,
  ...extra,
})
const rows = (counts: Record<string, number>) =>
  Object.entries(counts).flatMap(([user_id, n]) => Array.from({ length: n }, () => ({ user_id })))
const names = (list: { username: string }[]) => list.map((l) => l.username)

describe('rankDirectoryLearners', () => {
  it('orders by level, then badges, then lessons, then XP', () => {
    const users = [user('xp-low', 260), user('lessons', 260), user('badges', 260), user('level', 800), user('xp-high', 300)]
    const ranked = rankDirectoryLearners(
      users,
      rows({ badges: 3, lessons: 1, 'xp-low': 1, 'xp-high': 1 }),
      rows({ level: 1, badges: 1, lessons: 9, 'xp-low': 2, 'xp-high': 2 })
    )
    expect(names(ranked)).toEqual(['level', 'badges', 'lessons', 'xp-high', 'xp-low'])
  })

  it('leaves out learners with no finished lesson or no username', () => {
    const ranked = rankDirectoryLearners([user('a', 900), user('b', 900, { username: null }), user('c', 10)], [], rows({ b: 4, c: 1 }))
    expect(names(ranked)).toEqual(['c'])
  })

  it('shows public fields only, and the username when there is no name', () => {
    const [learner] = rankDirectoryLearners([user('Ann', 0, { name: ' ' })], [], rows({ Ann: 1 }))
    expect(learner).toEqual({ username: 'ann', name: 'ann', avatarUrl: null, initials: 'A', level: 1, badges: 0, lessons: 1 })
  })
})

describe('getDirectoryLearners', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test')
    vi.stubEnv('NEXT_PHASE', '')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    h.probeError = null
    h.pageError = null
    h.filters = []
    h.keptFor = []
    h.tables = { users: [user('ann', 100)], user_badges: [], user_lesson_progress: rows({ ann: 2 }) }
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('asks only for public learners who switched the listing on', async () => {
    expect(names(await getDirectoryLearners())).toEqual(['ann'])
    expect(h.filters).toContainEqual(['users', 'is_portfolio_public', true])
    expect(h.filters).toContainEqual(['users', 'show_in_directory', true])
    expect(h.filters).toContainEqual(['user_lesson_progress', 'status', 'completed'])
  })

  it('lists nobody while the switch column does not exist', async () => {
    h.probeError = { code: '42703', message: 'column users.show_in_directory does not exist' }
    expect(await getDirectoryLearners()).toEqual([])
  })

  it('throws on a failed read, except during a build', async () => {
    h.pageError = { message: 'down' }
    await expect(getDirectoryLearners()).rejects.toThrow('down')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    expect(await getDirectoryLearners()).toEqual([])
    expect(Math.min(...h.keptFor)).toBe(60)
  })

  // The production build has no database key, so its empty list must not stay up for an hour.
  it('keeps the empty list of a build without a database key for one minute only', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    expect(await getDirectoryLearners()).toEqual([])
    expect(h.keptFor).toEqual([60])
  })
})
