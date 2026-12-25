import React from 'react'
import type { PublicPortfolioPayload } from '@/lib/portfolio/portfolio-db'
import { SPLIT_TITLE, TINT_PANEL } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

interface PortfolioProgressProps {
  progress: PublicPortfolioPayload['progress']
}

function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function PortfolioProgress({ progress }: PortfolioProgressProps) {
  const { completedLessonsCount, totalLessonsCount, completedModulesCount, totalModulesCount, progressPercentage } = progress

  return (
    <section
      aria-label="Curriculum Mastery and Progress"
      className={cn(TINT_PANEL, 'p-4 md:p-12')}
    >
      <h2 className={cn(SPLIT_TITLE, 'px-2 pt-2 md:px-0 md:pt-0')}>Curriculum Mastery &amp; Progress</h2>
      <p className="mt-3 px-2 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty md:px-0">
        {progressPercentage}% of the 90 lessons complete.
      </p>

      <dl className="mt-6 grid gap-3 md:grid-cols-3">
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Lessons Completed</dt>
          <dd className="mt-1 font-display text-[2rem] font-bold leading-none tracking-[-0.03em] text-foreground">
            {completedLessonsCount} <span className="text-[1.125rem] font-semibold text-ink-muted">/ {totalLessonsCount}</span>
          </dd>
          <dd><Meter value={completedLessonsCount} max={totalLessonsCount} /></dd>
        </div>
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Modules Completed</dt>
          <dd className="mt-1 font-display text-[2rem] font-bold leading-none tracking-[-0.03em] text-foreground">
            {completedModulesCount} <span className="text-[1.125rem] font-semibold text-ink-muted">/ {totalModulesCount}</span>
          </dd>
          <dd><Meter value={completedModulesCount} max={totalModulesCount} /></dd>
        </div>
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Total Completion</dt>
          <dd className="mt-1 font-display text-[2rem] font-bold leading-none tracking-[-0.03em] text-foreground">
            {progressPercentage}%
          </dd>
          <dd className="mt-2 text-[0.875rem] leading-snug text-ink-muted">Tracked lesson completions across curriculum.</dd>
        </div>
      </dl>
    </section>
  )
}
