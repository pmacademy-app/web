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

/** The made-up learner on the example portfolio. Never give this name a quote or a result. */
export const EXAMPLE_LEARNER_NAME = 'Meera Nair'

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

/** Documents on the example portfolio the homepage draws, by module number. */
export const EXAMPLE_PORTFOLIO_DOCS = [
  { module: 1, about: 'Why bills stay open after they are paid' },
  { module: 2, about: 'How flatmates pay each other back' },
  { module: 5, about: 'One test on marking a bill paid' },
].map(({ module, about }) => ({ title: HOME_CAPSTONES[module - 1].deliverableType, about }))

/**
 * The shortened example of a first capstone. Its product, numbers and problem are made up for
 * this page. It must not mirror the real brief (config/capstones-v2.ts), whose biggest drop is
 * the step where owners share a link: an answer to that on a public page could be copied.
 * marketing-homepage-phase0c checks both that and the arithmetic.
 */
export const EXAMPLE_FUNNEL = [
  { label: 'Started a group', groups: 5000 },
  { label: 'Invited a flatmate', groups: 4500 },
  { label: 'Flatmate joined', groups: 3800 },
  { label: 'Added a bill', groups: 3400 },
  { label: 'Marked it paid', groups: 1190, highlight: true },
] as const

export const EXAMPLE_BRIEF = {
  title: 'Most groups add a bill but never mark it paid',
  problem:
    '3,400 groups added a bill last month. Only 1,190 marked one as paid, so 2,210 stopped there. No other step loses as many groups.',
  problemMore:
    'On calls, most people said the money had been paid. They sent it from their bank app and never came back to say so.',
  segment:
    'Flats of three or more. They are 2,400 of the 3,400 groups that added a bill, and one open bill there leaves several people unsure. I am leaving out couples for now, because they can keep track without an app.',
  job: 'When I pay a flatmate back, I want the app to know it is done, so neither of us has to check who still owes what.',
  metrics: [
    ['Main metric', 'Groups that add a bill and mark it paid. 35% today, 50% is the target.'],
    ['Guardrail', 'Bills marked paid that a flatmate later disputes. It is 2% today and must not rise.'],
    ['Riskiest assumption', 'The money has moved and only the app is out of date. Checking 20 open bills with both flatmates would show whether that is true.'],
  ],
} as const
