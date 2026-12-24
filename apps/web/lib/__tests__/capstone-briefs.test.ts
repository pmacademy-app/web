import { describe, expect, it } from 'vitest'
import { CAPSTONE_DEFINITIONS, CURRENT_CAPSTONE_VERSION, getCapstoneDefinition } from '@/config/capstones'
import { CAPSTONE_DEFINITIONS_V1 } from '@/config/capstones-v1'
import { CAPSTONE_BRIEFS_V2 } from '@/config/capstones-v2'
import {
  briefVersionForText,
  calculateCapstoneWordCount,
  leftoverGuidance,
  resolveBriefVersion,
  validateCapstoneSubmission,
} from '@/lib/capstones/capstones'
import { requirementsBelowPass, validateRubricScores } from '@/lib/capstones/rubric'

const v2 = Object.values(CAPSTONE_DEFINITIONS)

/** Rows of the first markdown table after a heading, header row dropped, cells trimmed. */
function table(markdown: string, heading: string): string[][] {
  const lines = markdown.slice(markdown.indexOf(heading)).split('\n')
  const first = lines.findIndex((line) => line.startsWith('|'))
  const rows: string[][] = []
  for (const line of lines.slice(first)) {
    if (!line.startsWith('|')) break
    rows.push(line.split('|').slice(1, -1).map((cell) => cell.trim()))
  }
  return rows.slice(2)
}
const num = (cell: string) => Number(cell.replace(/[,%$]/g, ''))
const sum = (rows: string[][], column: number) => rows.reduce((total, row) => total + num(row[column]), 0)

describe('capstone briefs, edition 2', () => {
  it('covers the same nine capstones as edition 1', () => {
    expect(Object.keys(CAPSTONE_DEFINITIONS)).toEqual(expect.arrayContaining(Object.keys(CAPSTONE_DEFINITIONS_V1)))
    expect(v2).toHaveLength(9)
  })

  it.each(v2.map((def) => [def.moduleSlug, def] as const))('%s: blank template, facts and unique requirements', (_, def) => {
    expect(def.dataPack).toContain('Kursi is made up')
    expect(new Set(def.requirements.map((r) => r.id)).size).toBe(def.requirements.length)
    // The template holds no answers: nothing in it counts as the learner's words.
    expect(calculateCapstoneWordCount(def.starterTemplate, def.starterTemplate).wordCount).toBe(0)
    expect(leftoverGuidance(def.starterTemplate, def).length).toBeGreaterThan(0)
    expect(JSON.stringify(def)).not.toMatch(/[\u2013\u2014]/)
    // Every requirement has a section of its own to go in.
    for (const { label } of def.requirements) expect(def.starterTemplate).toContain(label)
  })

  it('keeps the funnel numbers in the packs right', () => {
    const funnel = table(CAPSTONE_DEFINITIONS.foundations.dataPack!, '### Owners who signed up')
    funnel.slice(1).forEach((row, i) => {
      expect(Math.round((100 * num(row[1])) / num(funnel[i][1]))).toBe(num(row[2]))
    })
    const byType = table(CAPSTONE_DEFINITIONS.foundations.dataPack!, '### The same month')
    expect([sum(byType, 1), sum(byType, 2)]).toEqual([4000, 1040])

    const survey = table(CAPSTONE_DEFINITIONS.discovery.dataPack!, '### Survey')
    expect(sum(survey, 1)).toBe(212)
    for (const row of survey) expect(Math.round((100 * num(row[1])) / 212)).toBe(num(row[2]))

    for (const row of table(CAPSTONE_DEFINITIONS.metrics.dataPack!, '### Owners who signed up')) {
      expect(num(row[2]) + num(row[3])).toBe(num(row[1]))
    }
  })

  it('keeps the roadmap, API and strategy numbers right', () => {
    const features = table(CAPSTONE_DEFINITIONS.execution.dataPack!, '### The six features')
    expect(features).toHaveLength(6)
    expect(sum(features, 2)).toBe(43)

    const partners = table(CAPSTONE_DEFINITIONS.technical.dataPack!, '### Who uses the API')
    expect([sum(partners, 1), sum(partners, 2)]).toEqual([46, 100])

    const today = table(CAPSTONE_DEFINITIONS.strategy.dataPack!, '### Where Kursi is today')
    expect([sum(today, 1), sum(today, 2)]).toEqual([9000, 1100])
  })
})

describe('editions', () => {
  it('gives old work its old brief and new work the new one', () => {
    expect(getCapstoneDefinition('strategy', 1)?.title).toContain('PRD')
    expect(getCapstoneDefinition('strategy')?.title).toBe('Product Strategy Memo')
    expect(getCapstoneDefinition('strategy', 99)?.title).toBe('Product Strategy Memo')
  })

  it('keeps an old draft whose only work is inside a code block', () => {
    const { starterTemplate } = getCapstoneDefinition('discovery', 1)!
    expect(starterTemplate).toContain('```')
    const content = starterTemplate.replace('```', '```\nOwners forget to share the link')
    expect(resolveBriefVersion('discovery', { status: 'draft', brief_version: 1, content })).toBe(1)
  })

  it.each(Object.keys(CAPSTONE_BRIEFS_V2))('knows which edition of %s a text was typed on', (slug) => {
    const typed = (edition: number) => `${getCapstoneDefinition(slug, edition)!.starterTemplate}\nMy own words`
    const untouched = { status: 'draft', brief_version: 1, content: getCapstoneDefinition(slug, 1)!.starterTemplate }
    for (const row of [null, untouched]) {
      expect(briefVersionForText(slug, row, typed(1))).toBe(1)
      expect(briefVersionForText(slug, row, typed(2))).toBe(2)
    }
    expect(briefVersionForText(slug, { ...untouched, content: typed(1) }, 'All rewritten')).toBe(1)
  })

  it('moves only an untouched draft to the new edition', () => {
    const template = CAPSTONE_DEFINITIONS_V1.design.starterTemplate
    const row = { status: 'draft', brief_version: 1, content: template }
    expect(resolveBriefVersion('design', null)).toBe(CURRENT_CAPSTONE_VERSION)
    expect(resolveBriefVersion('design', row)).toBe(CURRENT_CAPSTONE_VERSION)
    expect(resolveBriefVersion('design', { ...row, content: `${template}\nThe save button gives no feedback.` })).toBe(1)
    expect(resolveBriefVersion('design', { ...row, status: 'submitted' })).toBe(1)
  })
})

describe('submission check', () => {
  const def = CAPSTONE_DEFINITIONS.execution
  const answer = 'We ship the preview first because most owners stop before they share the link. '.repeat(30)

  it('does not count template text, table pipes or separators', () => {
    const table = '| Feature | Reach |\n|---|---|\n| Preview | 7,800 |'
    expect(calculateCapstoneWordCount(table).wordCount).toBe(4)
    const padded = `${def.starterTemplate}\nTwo words`
    expect(calculateCapstoneWordCount(padded, def.starterTemplate).wordCount).toBe(2)
  })

  it('refuses work with guidance left in, and names the lines', () => {
    const result = validateCapstoneSubmission('execution', `${def.starterTemplate}\n${answer}`)
    expect(result.isValid).toBe(false)
    expect(result.reason).toContain('Why did you choose these impact and confidence values?')
    expect(result.reason).toContain('Delete')
  })

  it('accepts the same work once the guidance is gone, with headings and tables kept', () => {
    const cleaned = def.starterTemplate.split('\n').filter((line) => !/^\*[^*]/.test(line)).join('\n')
    expect(validateCapstoneSubmission('execution', `${cleaned}\n${answer}`)).toMatchObject({ isValid: true })
  })

  it('finds placeholders and pre-filled answers in edition 1', () => {
    const template = CAPSTONE_DEFINITIONS_V1.strategy.starterTemplate
    const left = leftoverGuidance(template, CAPSTONE_DEFINITIONS_V1.strategy)
    expect(left).toContain('Given [initial state]')
    const technical = CAPSTONE_DEFINITIONS_V1.technical.starterTemplate
    expect(calculateCapstoneWordCount(technical, technical).wordCount).toBe(0)
  })
})

describe('pass mark', () => {
  const pass = { req_scoring: 2, req_roadmap: 3, req_defense: 2 }

  it('needs 2 on every requirement', () => {
    expect(requirementsBelowPass('execution', pass, 2)).toEqual([])
    expect(requirementsBelowPass('execution', { ...pass, req_defense: 1 }, 2)).toEqual(['Trade-off Memo'])
  })

  it('scores old work against the old requirements', () => {
    const old = { req_scope: 2, req_user_stories: 2, req_edge_cases: 2, req_nfrs: 2 }
    expect(validateRubricScores('strategy', old, 1).valid).toBe(true)
    expect(validateRubricScores('strategy', old, 2).valid).toBe(false)
  })
})
