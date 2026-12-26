import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createServiceRoleClient } from '@/lib/supabase'
import { getServerUser } from '@/lib/auth'
import { getWeeklyLeaderboard, getFriendLeaderboard, getCohortsData, topAndOwnRow } from '@/lib/leaderboard/leaderboard-db'
import { LeaderboardHeader } from '@/components/leaderboard/LeaderboardHeader'
import { LeaderboardScopeSwitcher } from '@/components/leaderboard/LeaderboardScopeSwitcher'
import { Trophy } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Consistency Leaderboard & Cohorts',
  description:
    'Weekly product management learning consistency rankings, study streak accountability, friend comparisons, and cohorts.',
}

export default async function LeaderboardPage() {
  const user = await getServerUser()
  if (!user) {
    redirect('/login')
  }

  const supabase = createServiceRoleClient()
  const [weeklyPayload, cohortsList] = await Promise.all([
    getWeeklyLeaderboard(supabase, user.id),
    getCohortsData(supabase, user.id),
  ])
  const friendScopedEntries = await getFriendLeaderboard(supabase, user.id, weeklyPayload.entries)

  const { isOptedIn, entries, personalEntry } = weeklyPayload
  // The list also holds learners with no activity this week; the label counts only the active.
  const activeThisWeek = entries.filter((e) => e.xpEarned > 0 || e.lessonsCompleted > 0).length

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header, Personal Metrics, & Sophisticated Action Modals */}
      <LeaderboardHeader
        personalEntry={personalEntry}
        initialOptedIn={isOptedIn}
        cohortsList={cohortsList}
        friendEntries={friendScopedEntries}
        currentUserId={user.id}
      />

      {/* Main Leaderboard Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold font-serif text-foreground flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" /> Consistency Rankings
          </h2>
          <span className="text-xs text-muted-foreground font-mono">
            {activeThisWeek} Active This Week
          </span>
        </div>

        <LeaderboardScopeSwitcher
          globalEntries={topAndOwnRow(entries)}
          globalPersonalEntry={personalEntry}
          weekStart={weeklyPayload.weekStart}
          joinedCohorts={cohortsList.filter((c) => c.isMember)}
          friendEntries={friendScopedEntries}
        />
      </div>
    </div>
  )
}
