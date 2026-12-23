'use client'

import React from 'react'
import { getProficiencyLevel, SKILL_CLUSTER_IDS, type SkillRadarSummary } from '@/lib/skillRadar'
import { SkillRadarMini } from '@/components/marketing/site/skill-radar-mini'
import type { SkillValues } from '@/types'

interface PortfolioSkillRadarProps {
  skillRadar: SkillRadarSummary
  /** Sits in a half-width column beside the progress box. */
  className?: string
}

export function PortfolioSkillRadar({ skillRadar, className }: PortfolioSkillRadarProps) {
  const { breakdown, overallScore } = skillRadar
  const overallLevel = getProficiencyLevel(overallScore)

  // The drawing's outer ring is 80, a score's is 100.
  const values = Object.fromEntries(
    SKILL_CLUSTER_IDS.map((id) => [id, (breakdown.find((c) => c.id === id)?.score ?? 0) * 0.8]),
  ) as SkillValues

  return (
    <section aria-label="Competency Skill Radar" className={`rounded-[1.375rem] bg-surface-muted p-6 sm:rounded-[1.75rem] sm:p-10 ${className ?? ''}`}>
      <h2 className="font-display text-[clamp(1.625rem,2.6vw,2.25rem)] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground text-balance">Competency Skill Radar</h2>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty">
        Continuous 0 to 100 mastery scores across 7 core Product Management clusters.
      </p>
      <p className="mt-4 inline-flex min-h-10 items-center rounded-[0.75rem] bg-surface px-4 text-[0.9375rem] font-semibold text-foreground">
        Overall Craft Score: {overallScore} / 100 ({overallLevel})
      </p>

      <SkillRadarMini values={values} className="mx-auto mt-6 h-auto w-full max-w-[26rem]" />

      <ul className="mt-6 divide-y divide-border border-y border-border">
        {breakdown.map((cluster) => (
          <li key={cluster.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
            <span className="flex items-center gap-2 text-[0.9375rem] font-semibold capitalize text-foreground">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: `var(--color-skill-${cluster.id})` }} />
              {cluster.label}
            </span>
            <span className="font-mono text-[0.875rem] text-ink-muted max-sm:justify-self-end sm:order-3">
              {cluster.score} / 100 · {cluster.level}
            </span>
            <span className="col-span-2 h-2 overflow-hidden rounded-full bg-surface sm:col-span-1 sm:order-2">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(5, cluster.score))}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
