'use client'

import React from 'react'
import { getProficiencyLevel, SKILL_CLUSTER_IDS, type SkillRadarSummary } from '@/lib/skillRadar'
import { SPLIT_TITLE } from '@/components/marketing/styles'
import { SkillRadarMini } from '@/components/marketing/site/skill-radar-mini'
import type { SkillValues } from '@/types'

interface PortfolioSkillRadarProps {
  skillRadar: SkillRadarSummary
}

export function PortfolioSkillRadar({ skillRadar }: PortfolioSkillRadarProps) {
  const { breakdown, overallScore } = skillRadar
  const overallLevel = getProficiencyLevel(overallScore)

  // The drawing's outer ring is 80, a score's is 100.
  const values = Object.fromEntries(
    SKILL_CLUSTER_IDS.map((id) => [id, (breakdown.find((c) => c.id === id)?.score ?? 0) * 0.8]),
  ) as SkillValues

  return (
    <section aria-label="Competency skill radar" className="grid gap-10 px-3 py-14 md:px-0 md:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
      <div className="min-w-0">
        <h2 className={SPLIT_TITLE}>Seven skills</h2>
        <p className="mt-4 max-w-[24em] text-[1.1875rem] leading-[1.55] text-ink-muted text-pretty">
          Drawn from the lessons and quizzes finished so far.
        </p>
        <p className="mt-4 text-[0.9375rem] font-semibold text-foreground">
          Overall craft score: {overallScore} / 100 ({overallLevel})
        </p>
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
            <span className="col-span-2 h-2 overflow-hidden rounded-full bg-surface-muted sm:col-span-1 sm:order-2">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(5, cluster.score))}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      </div>
      <SkillRadarMini values={values} className="mx-auto h-auto w-full max-w-[35rem]" />
    </section>
  )
}
