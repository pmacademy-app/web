/**
 * Marketing homepage constants: the single place for sample links, demo labels and
 * the capstone list the homepage shows.
 *
 * Server-side only in practice. HOME_CAPSTONES is derived from `config/capstones.ts`,
 * which carries every capstone's starter template, so importing this file from a
 * client island would ship those templates to the browser. Client islands receive
 * the values they need as props instead.
 */

import { CAPSTONE_DEFINITIONS, type CapstoneDefinition } from '@/config/capstones'

/**
 * A real, public learner portfolio used as the homepage's sample (owner decision).
 * No homepage link points here yet: restore the link once the exemplar portfolio is finished.
 */
export const SAMPLE_PORTFOLIO_PATH = '/p/adityagangwani'

/** The only learner name any homepage mock may show. */
export const SAMPLE_LEARNER_NAME = 'Sample Learner'

/** Exported render of the certificate card. The image itself is stamped as a sample. */
export const SAMPLE_CERTIFICATE_SRC = '/marketing/sample-certificate.jpg'

export type HomeCapstoneSkill = CapstoneDefinition['competencyCluster']

export interface HomeCapstone {
  /** Module and capstone number, 1 to 9. */
  number: number
  moduleSlug: string
  moduleTitle: string
  /** Display title. Matches config/capstones.ts except where overridden below. */
  title: string
  /** Competency cluster; pair with `var(--color-skill-<skill>)` for colour. */
  skill: HomeCapstoneSkill
  deliverableType: string
  tagline: string
  /** The sections the brief asks for, as the capstone names them. */
  sections: string[]
}

/** The nine real capstones, in module order, with homepage-safe titles. */
export const HOME_CAPSTONES: readonly HomeCapstone[] = Object.values(CAPSTONE_DEFINITIONS)
  .map((def): HomeCapstone => {
    // moduleNumber and moduleTitle come from MODULE_META via config/capstones.ts.
    return {
      number: def.moduleNumber,
      moduleSlug: def.moduleSlug,
      moduleTitle: def.moduleTitle,
      title: def.title,
      skill: def.competencyCluster,
      deliverableType: def.deliverableType,
      tagline: def.tagline,
      sections: def.requirements.map((requirement) => requirement.label),
    }
  })
  .sort((a, b) => a.number - b.number)

/** Zero-padded index for numbered ledgers and steps: 1 -> "01". */
export function padIndex(n: number): string {
  return String(n).padStart(2, '0')
}

/** Documents on the sample portfolio the homepage draws, by module number. */
export const SAMPLE_PORTFOLIO_DOCS = [
  { module: 1, about: 'Kursi, the missing first booking' },
  { module: 2, about: 'What owners said about sharing their link' },
  { module: 5, about: 'One test on the step where owners drop off' },
].map(({ module, about }) => ({ title: HOME_CAPSTONES[module - 1].deliverableType, about }))

/**
 * Kursi's sign-up funnel, drawn in the hero. Kursi is made up for the course; the numbers
 * are those of the Module 1 data pack (marketing-homepage-phase0c checks they match).
 */
export const KURSI_FUNNEL = [
  { label: 'Signed up', owners: 4000 },
  { label: 'Set up services', owners: 2600 },
  { label: 'Shared the link', owners: 1040, highlight: true },
  { label: 'First booking', owners: 780 },
  { label: 'Still using', owners: 546 },
] as const
