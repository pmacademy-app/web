/**
 * Design token constants for use in TypeScript (SVG, animation configs).
 * Raw hex values live ONLY here — never in component files.
 * Components reference these constants or CSS variables.
 */

import type { SkillCluster } from '@/types'

// ─── Competency Colors (Sprint 1 §4.3) ───────────────────────────────────────

export const SKILL_COLORS: Record<SkillCluster, string> = {
  discovery:  '#14B8A6',
  strategy:   '#10B981',
  design:     '#38BDF8',
  execution:  '#F59E0B',
  growth:     '#8B5CF6',
  leadership: '#F43F5E',
  technical:  '#64748B',
}

export const SKILL_LABELS: Record<SkillCluster, string> = {
  discovery:  'Discovery & Research',
  strategy:   'Strategy',
  design:     'Design & UX',
  execution:  'Execution & Delivery',
  growth:     'Metrics & Growth',
  leadership: 'Leadership & Communication',
  technical:  'Technical Fluency',
}
