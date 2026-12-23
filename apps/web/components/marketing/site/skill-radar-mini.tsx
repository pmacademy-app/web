/**
 * Small skill radar drawing (server component): seven axes in the skill colours.
 * The labels are short on purpose; the learner's real radar uses SKILL_LABELS.
 */

import { SKILL_CLUSTER_IDS } from '@/lib/skillRadar'
import type { SkillCluster, SkillValues } from '@/types'

const SHORT_LABEL: Record<SkillCluster, string> = {
  discovery: 'Discovery',
  strategy: 'Strategy',
  design: 'Design',
  execution: 'Execution',
  growth: 'Metrics',
  leadership: 'Leadership',
  technical: 'Technical',
}

const CX = 160
const CY = 112
const R = 84

function at(i: number, radius: number): [number, number] {
  const angle = (Math.PI * 2 * i) / SKILL_CLUSTER_IDS.length - Math.PI / 2
  // Rounded so the server and the browser print the same numbers.
  return [Math.round((CX + radius * Math.cos(angle)) * 10) / 10, Math.round((CY + radius * Math.sin(angle)) * 10) / 10]
}

const ring = (radius: number) => SKILL_CLUSTER_IDS.map((_, i) => at(i, radius).join(',')).join(' ')

export function SkillRadarMini({ values, className }: { values: SkillValues; className?: string }) {
  return (
    <svg viewBox="0 0 320 224" role="img" aria-label="Skill radar with seven product skills" className={className}>
      <polygon points={ring(R)} fill="var(--color-surface)" stroke="var(--color-border)" />
      {[0.33, 0.66].map((k) => (
        <polygon key={k} points={ring(R * k)} fill="none" stroke="var(--color-border)" />
      ))}
      <polygon
        points={SKILL_CLUSTER_IDS.map((id, i) => at(i, (R * values[id]) / 80).join(',')).join(' ')}
        fill="color-mix(in srgb, var(--color-primary) 16%, transparent)"
        stroke="var(--color-primary)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {SKILL_CLUSTER_IDS.map((id, i) => {
        const [x, y] = at(i, (R * values[id]) / 80)
        const [lx, ly] = at(i, R + 13)
        const side = Math.abs(lx - CX) < 8 ? 'middle' : lx > CX ? 'start' : 'end'
        return (
          <g key={id}>
            <circle cx={x} cy={y} r={4.5} fill={`var(--color-skill-${id})`} stroke="var(--color-surface)" strokeWidth={1.5} />
            <text x={lx} y={ly + 4} fontSize={10.5} fontWeight={600} textAnchor={side} fill="var(--color-foreground)">
              {SHORT_LABEL[id]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
