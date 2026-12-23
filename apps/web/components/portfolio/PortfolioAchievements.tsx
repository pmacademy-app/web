import React from 'react'
import { Award } from 'lucide-react'
import type { PublicPortfolioPayload } from '@/lib/portfolio/portfolio-db'
import { BADGE_DEFINITIONS } from '@/config/badges'

interface PortfolioAchievementsProps {
  user: PublicPortfolioPayload['user']
  progress?: PublicPortfolioPayload['progress']
  capstonesCount?: number
}

export function PortfolioAchievements({ user, progress, capstonesCount = 0 }: PortfolioAchievementsProps) {
  const { currentStreak, longestStreak, totalXp, levelInfo } = user
  const lessonsCompletedCount = progress?.completedLessonsCount ?? 0
  const modulesCompletedCount = progress?.completedModulesCount ?? 0

  // Compute earned badges dynamically based on public user achievements
  const earnedBadges = BADGE_DEFINITIONS.filter((badge) => {
    switch (badge.key) {
      case 'first_lesson':
        return lessonsCompletedCount >= 1
      case 'module_complete':
        return modulesCompletedCount >= 1
      case 'curriculum_explorer':
        return lessonsCompletedCount >= 30
      case 'first_level_up':
        return levelInfo.level >= 2
      case 'xp_1000':
        return totalXp >= 1000
      case 'xp_5000':
        return totalXp >= 5000
      case 'streak_7':
        return Math.max(currentStreak, longestStreak) >= 7
      case 'streak_30':
        return Math.max(currentStreak, longestStreak) >= 30
      case 'first_capstone':
        return capstonesCount >= 1
      case 'capstones_all':
        return capstonesCount >= 9
      case 'portfolio_published':
        return true
      case 'pm_academy_graduate':
        return lessonsCompletedCount >= 90
      default:
        return false
    }
  })

  const stats = [
    { label: 'Curriculum Tier', value: `Level ${levelInfo.level} Learner`, note: `Tier ${levelInfo.level}` },
    { label: 'Total Experience', value: `${totalXp.toLocaleString()} XP`, note: 'Activity Record' },
    { label: 'Current Streak', value: `${currentStreak} Days`, note: 'Active Habit' },
    { label: 'Longest Streak', value: `${longestStreak} Days`, note: 'Personal Record' },
  ]

  return (
    <section aria-labelledby="achievements-heading" className="overflow-hidden rounded-[1.375rem] border border-border bg-surface sm:rounded-3xl">
      <div className="p-6 sm:p-10">
        <h2 id="achievements-heading" className="font-display text-[clamp(1.625rem,2.6vw,2.25rem)] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground text-balance">
          Achievements &amp; Milestones
        </h2>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
          Curriculum level, study streaks, and earned milestone badges.
        </p>
      </div>

      <dl className="grid gap-px border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="min-w-0 bg-surface p-5 sm:p-6">
            <dt className="text-[0.9375rem] font-semibold text-ink-muted">{stat.label}</dt>
            <dd className="mt-1 truncate font-display text-[1.5rem] font-extrabold tracking-[-0.03em] text-foreground">{stat.value}</dd>
            <dd className="mt-0.5 text-[0.875rem] font-semibold text-primary">{stat.note}</dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-border p-6 sm:p-10">
        <h3 className="text-[0.9375rem] font-bold text-foreground">Earned Badges ({earnedBadges.length})</h3>

        {earnedBadges.length === 0 ? (
          <p className="mt-3 text-[1rem] text-ink-muted">No public milestone badges earned yet.</p>
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {earnedBadges.map((b) => (
              <li key={b.key} className="flex items-center gap-3 rounded-[1rem] bg-tint p-3.5">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[0.75rem] bg-surface text-primary">
                  <Award className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[1rem] font-bold text-foreground">{b.name}</span>
                  <span className="block text-[0.875rem] text-ink-muted">{b.category}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
