import React from 'react'
import type { PublicPortfolioPayload } from '@/lib/portfolio/portfolio-db'
import { skillAccent } from '@/components/marketing/styles'

interface PortfolioProgressProps {
  progress: PublicPortfolioPayload['progress']
  /** Sits in a half-width column beside the skill radar. */
  className?: string
}

function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function PortfolioProgress({ progress, className }: PortfolioProgressProps) {
  const { completedLessonsCount, totalLessonsCount, completedModulesCount, totalModulesCount, progressPercentage } = progress

  return (
    <section
      aria-label="Curriculum Mastery and Progress"
      style={skillAccent('strategy')}
      className={`bg-tint rounded-[1.375rem] p-6 sm:rounded-[1.75rem] sm:p-10 ${className ?? ''}`}
    >
      <h2 className="font-display text-[clamp(1.625rem,2.6vw,2.25rem)] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground text-balance">Curriculum Mastery &amp; Progress</h2>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        Structured PM curriculum progress across 90 rigor-tested lessons.
      </p>
      <p className="mt-4 inline-flex min-h-10 items-center rounded-[0.75rem] bg-surface px-4 text-[0.9375rem] font-semibold text-foreground">
        {progressPercentage}% Curriculum Complete
      </p>

      <dl className="mt-6 grid gap-3">
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Lessons Completed</dt>
          <dd className="mt-1 font-display text-[2rem] font-extrabold leading-none tracking-[-0.03em] text-foreground">
            {completedLessonsCount} <span className="text-[1.125rem] font-semibold text-ink-muted">/ {totalLessonsCount}</span>
          </dd>
          <dd><Meter value={completedLessonsCount} max={totalLessonsCount} /></dd>
        </div>
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Modules Completed</dt>
          <dd className="mt-1 font-display text-[2rem] font-extrabold leading-none tracking-[-0.03em] text-foreground">
            {completedModulesCount} <span className="text-[1.125rem] font-semibold text-ink-muted">/ {totalModulesCount}</span>
          </dd>
          <dd><Meter value={completedModulesCount} max={totalModulesCount} /></dd>
        </div>
        <div className="rounded-[1rem] bg-surface p-5">
          <dt className="text-[0.9375rem] font-semibold text-ink-muted">Total Completion</dt>
          <dd className="mt-1 font-display text-[2rem] font-extrabold leading-none tracking-[-0.03em] text-foreground">
            {progressPercentage}%
          </dd>
          <dd className="mt-2 text-[0.875rem] leading-snug text-ink-muted">Tracked lesson completions across curriculum.</dd>
        </div>
      </dl>
    </section>
  )
}
