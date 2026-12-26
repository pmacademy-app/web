/**
 * The public learner list (/learners and its homepage section).
 *
 * Listed: portfolio public, listing switched on in Settings, a username, and at least one
 * finished lesson. Order: level, then badges, then lessons finished. Capstones are left out on
 * purpose (owner decision, 2026-12-26).
 */
import { unstable_cache } from 'next/cache'

import { getInitialsFromName, resolveAvatarPublicUrl } from '@/lib/avatar/avatar-service'
import { CURRICULUM_LESSON_COUNT } from '@/lib/curriculum-registry'
import { fetchAllRows, type Db, type Selected } from '@/lib/db'
import { LEADERBOARD_CACHE_TAG } from '@/lib/leaderboard/leaderboard-db'
import { log } from '@/lib/monitoring/log'
import { createServiceRoleClient } from '@/lib/supabase'
import { calculateLevel } from '@/lib/xp/xp'

export interface DirectoryLearner {
  username: string
  name: string
  avatarUrl: string | null
  initials: string
  level: number
  badges: number
  lessons: number
}

export type DirectoryUserRow = Selected<'users', 'id' | 'username' | 'name' | 'avatar_url' | 'total_xp'>

/** Rows per user id. */
function countByUser(rows: { user_id: string }[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { user_id } of rows) counts.set(user_id, (counts.get(user_id) ?? 0) + 1)
  return counts
}

export function rankDirectoryLearners(
  users: DirectoryUserRow[],
  badgeRows: { user_id: string }[],
  lessonRows: { user_id: string }[]
): DirectoryLearner[] {
  const badges = countByUser(badgeRows)
  const lessons = countByUser(lessonRows)

  return users
    .filter((user) => user.username && lessons.has(user.id))
    .map((user) => {
      const username = user.username!.trim().toLowerCase()
      const name = user.name?.trim() || username
      return {
        xp: user.total_xp,
        learner: {
          username,
          name,
          avatarUrl: resolveAvatarPublicUrl(user.avatar_url),
          initials: getInitialsFromName(name),
          level: calculateLevel(user.total_xp).level,
          badges: badges.get(user.id) ?? 0,
          lessons: Math.min(lessons.get(user.id)!, CURRICULUM_LESSON_COUNT),
        },
      }
    })
    .sort(
      (a, b) =>
        b.learner.level - a.learner.level ||
        b.learner.badges - a.learner.badges ||
        b.learner.lessons - a.learner.lessons ||
        b.xp - a.xp ||
        a.learner.username.localeCompare(b.learner.username)
    )
    .map(({ learner }) => learner)
}

async function loadDirectory(db: Db): Promise<DirectoryLearner[]> {
  // Before 20261226000002 is applied the switch does not exist, so nobody has agreed to be listed.
  const { error } = await db.from('users').select('show_in_directory').limit(1)
  if (error?.code === '42703') return []

  const [users, badgeRows, lessonRows] = await Promise.all([
    fetchAllRows<DirectoryUserRow>((from, to) =>
      db
        .from('users')
        .select('id, username, name, avatar_url, total_xp')
        .eq('is_portfolio_public', true)
        .eq('show_in_directory', true)
        .not('username', 'is', null)
        .order('id', { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<{ user_id: string }>((from, to) =>
      db
        .from('user_badges')
        .select('user_id')
        .order('user_id', { ascending: true })
        .order('badge_id', { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<{ user_id: string }>((from, to) =>
      db
        .from('user_lesson_progress')
        .select('user_id')
        .eq('status', 'completed')
        .order('user_id', { ascending: true })
        .order('lesson_id', { ascending: true })
        .range(from, to)
    ),
  ])
  return rankDirectoryLearners(users, badgeRows, lessonRows)
}

/**
 * The list for a build that cannot read the database. The production build runs on GitHub without
 * the service-role key, so its pages start with no learners. The one-minute limit caps the whole
 * page's, so the server, which has the key, fills the list right after a deploy.
 */
const emptyBuildList = () =>
  unstable_cache(async (): Promise<DirectoryLearner[]> => [], ['learner-directory', 'build'], { revalidate: 60 })()

/**
 * Every listed learner, best progress first. Cached for an hour under the leaderboard's tag: the
 * writes that purge that tag (name, avatar, portfolio settings, account deletion) are the ones
 * that change this list too.
 *
 * Throws when the database cannot be read, so /learners keeps its last good copy. A build never
 * fails for it.
 */
export async function getDirectoryLearners(): Promise<DirectoryLearner[]> {
  const building = process.env.NEXT_PHASE === 'phase-production-build'
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return building ? emptyBuildList() : []
  }
  try {
    return await unstable_cache(() => loadDirectory(createServiceRoleClient()), ['learner-directory', 'v1'], {
      tags: [LEADERBOARD_CACHE_TAG],
      revalidate: 3600,
    })()
  } catch (error) {
    log.warn('learner_directory.read_failed', { error: error instanceof Error ? error.message : String(error) })
    if (building) return emptyBuildList()
    throw error
  }
}
