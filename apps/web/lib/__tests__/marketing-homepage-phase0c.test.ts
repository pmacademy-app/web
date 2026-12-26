import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

import { CAPSTONE_DEFINITIONS } from '@/config/capstones'
import { HOME_CAPSTONES, EXAMPLE_BRIEF, EXAMPLE_FUNNEL } from '@/config/marketing'

/**
 * Phase 0.C — the homepage sells what exists.
 *
 * `docs/IMPLEMENTATION_PLAN.md` §Phase 0.C sets a binding claims policy: every number and
 * capability on the landing page must be traceable to this repository, and the page may
 * not manufacture learner counts, outcome statistics, hiring claims or testimonials. A
 * checklist signed by a reviewer catches that once; these tests catch it on every commit.
 *
 * They deliberately assert structure and prohibitions rather than copy. Asserting exact
 * marketing sentences would fail on every wording change and teach people to update the
 * test without reading it. What must not drift is: the seven-section shape, CTAs that
 * resolve to real routes, the testimonial floor, and the absence of invented proof.
 */

const ROOT = path.resolve(import.meta.dirname, '../../')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')
const CONTENT_DIST = path.resolve(ROOT, '../../content/dist')

/** Strips comments so a doc note is never mistaken for shipped copy or an import. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '')
}

const PAGE = 'app/(marketing)/page.tsx'

/**
 * Redesign of 25 December 2026 (changed deliberately): the owner approved five sections,
 * the hero, the path, the proof, the questions and the closing sky, plus testimonials
 * (switched off). Order is still pinned. 26 December 2026: the owner asked for PM Fellow
 * to be promoted, so it has its own section after the portfolio. Later that day the owner
 * approved how it works, a finished example document and the founder's section, and asked for the learners list.
 */
const HOME_COMPOSITION = [
  'PageAnalytics',
  'SectionViewTracker',
  'HeroSection',
  'HowItWorksSection',
  'ExampleSection',
  'CurriculumSection',
  'PortfolioSection',
  'LearnersSection',
  'FellowSection',
  'FounderSection',
  'PublishedTestimonialsSection',
  'HomeFaqSection',
  'FinalCTASection',
] as const

/** Every homepage section file plus the islands and drawings they render. */
const HOME_SECTION_FILES = [
  'components/marketing/sections/hero.tsx',
  'components/marketing/sections/how-it-works.tsx',
  'components/marketing/sections/example.tsx',
  'components/marketing/sections/founder.tsx',
  'components/marketing/sections/learners.tsx',
  'components/marketing/sections/hero-panes.tsx',
  'components/marketing/sections/product-window.tsx',
  'components/marketing/sections/curriculum.tsx',
  'components/marketing/sections/module-picker.tsx',
  'components/marketing/sections/portfolio.tsx',
  'components/marketing/sections/fellow.tsx',
  'components/marketing/sections/published-testimonials.tsx',
  'components/marketing/sections/home-faq.tsx',
  'components/marketing/sections/final-cta.tsx',
  'components/marketing/sections/final-cta-link.tsx',
  'components/marketing/site/skill-radar-mini.tsx',
]

describe('Phase 0.C — landing page composition', () => {
  it('composes the planned sections, each once, in the planned order', () => {
    const source = code(read(PAGE))

    let previous = -1
    for (const section of HOME_COMPOSITION) {
      const tag = `<${section} />`
      const at = source.indexOf(tag)
      expect(at, `${section} is not rendered`).toBeGreaterThan(-1)
      expect(source.indexOf(tag, at + 1), `${section} is rendered twice`).toBe(-1)
      expect(at, `${section} is out of order`).toBeGreaterThan(previous)
      previous = at
    }
  })

  it('renders no section components beyond the planned list', () => {
    const source = code(read(PAGE))
    const rendered = [...source.matchAll(/<([A-Z][A-Za-z]*)\s*\/>/g)].map((m) => m[1])
    expect(rendered).toEqual([...HOME_COMPOSITION])
  })

})

describe('Phase 0.C — CTAs resolve to real destinations', () => {
  it('the signup link resolves the signup address and fires its event', () => {
    const source = code(read('components/marketing/sections/final-cta-link.tsx'))
    // useSignupHref wraps appHref('/signup') (relative until the learner app moves to its
    // own address) and adds the visitor's utm_* after mount.
    expect(source).toContain('useSignupHref()')
    expect(source).toContain('trackHeroCTAClick(location)')
    expect(code(read('components/marketing/sections/hero.tsx'))).toContain('<FinalCtaLink location="hero"')
  })

  it('"no account needed" is true: lesson 1 is public and shown whole', () => {
    expect(code(read('components/marketing/sections/hero.tsx'))).toContain('/lessons/lesson-001')
    // The academy route is the source of truth for which lessons are public samples.
    const ids = (rel: string) => code(read(rel)).match(/SAMPLE_LESSON_IDS = (\[[^\]]*\])/)?.[1]
    const academy = ids('app/(app)/academy/[moduleSlug]/[lessonId]/page.tsx')
    expect(academy).toContain('les_zoyq8a')
    expect(ids('app/(marketing)/lessons/[slug]/page.tsx')).toBe(academy)
    expect(code(read('app/(marketing)/lessons/[slug]/page.tsx'))).toContain('.slice(0, isSample ? undefined : 8)')
  })

  it('lesson-001 exists in compiled content, so the main CTA is not a dead link', () => {
    expect(existsSync(path.join(CONTENT_DIST, 'lessons/les_zoyq8a.json'))).toBe(true)
  })
})

describe('Phase 0.C — claims are traceable to the repository', () => {
  // Homepage redesign (changed deliberately): widened from four files to every homepage
  // section file, so new sections are held to the same claims policy.
  const marketingSources = HOME_SECTION_FILES.map((rel) => ({ rel, source: code(read(rel)) }))

  it('the 90-lesson and 9-capstone anchors match the shipped content and config', () => {
    const curriculum = JSON.parse(
      readFileSync(path.join(CONTENT_DIST, 'curriculum.json'), 'utf8')
    ) as { lessons: unknown[] }
    expect(curriculum.lessons).toHaveLength(90)

    expect(Object.keys(CAPSTONE_DEFINITIONS)).toHaveLength(9)

    // Changed deliberately (owner, 2026-12-26): the hero leads with the first document. The
    // lesson count sits in "How it works" and is read from the curriculum, not typed.
    expect(code(read('components/marketing/sections/how-it-works.tsx'))).toContain('{COURSE_TOTALS.lessons} lessons')
  })

  it('does not invent learner counts, ratings or outcome statistics', () => {
    // The shapes an unsourced proof claim takes: "12,000 learners", "4.9/5",
    // "87% got hired", "trusted by 500 PMs".
    const fabrications = [
      /\b\d[\d,.]*\+?\s*(learners|students|graduates|alumni|members)\b/i,
      /\b\d(\.\d)?\s*\/\s*5\b/,
      /\b\d{1,3}\s*%\s*(of\s+)?(learners|students|graduates|users|got|landed|hired)/i,
      /\btrusted by\b/i,
      /\bjoin \d/i,
      /\b(average|median)\s+salary\b/i,
      /\bhiring partners?\b/i,
    ]

    for (const { rel, source } of marketingSources) {
      for (const pattern of fabrications) {
        expect(source, `${rel} contains an unsourced proof claim: ${pattern}`).not.toMatch(
          pattern
        )
      }
    }
  })

  it('shows one learner count, the 500+ the owner allows, and only in the hero', () => {
    const counts = marketingSources.flatMap(({ rel, source }) =>
      [...source.matchAll(/\b\d[\d,]*\+? people\b/gi)].map((m) => `${rel} ${m[0]}`)
    )
    expect(counts).toEqual(['components/marketing/sections/hero.tsx 500+ people'])
  })

  it('shows an example document whose numbers agree, and never the real brief', () => {
    const groups = EXAMPLE_FUNNEL.map((step) => step.groups)
    const [added, paid] = groups.slice(-2)
    const drops = groups.slice(1).map((n, i) => groups[i] - n)
    expect(Math.max(...drops)).toBe(added - paid)
    for (const n of [added, paid, added - paid]) expect(EXAMPLE_BRIEF.problem).toContain(n.toLocaleString('en-US'))
    expect(EXAMPLE_BRIEF.metrics[0][1]).toContain(`${(paid / added) * 100}% today`)
    // The real brief loses most at its third step, at 40%. Same shape means same answer.
    expect(drops.indexOf(Math.max(...drops))).not.toBe(1)
    expect(paid / added).not.toBe(0.4)
    // An answer to the real module 1 brief on a public page could be copied into it.
    for (const { rel, source } of [...marketingSources, { rel: 'config/marketing.ts', source: code(read('config/marketing.ts')) }]) {
      expect(source, `${rel} names the course's product`).not.toMatch(/kursi/i)
    }
  })

  it('does not promise a job, an interview or a guaranteed outcome', () => {
    const overpromises = [/\bguarantee/i, /\bland (a|your) (job|role|offer)\b/i, /\bget hired\b/i]

    for (const { rel, source } of marketingSources) {
      for (const pattern of overpromises) {
        expect(source, `${rel} overpromises an outcome: ${pattern}`).not.toMatch(pattern)
      }
    }
  })

  it('never says capstones are reviewed, graded, given feedback or verified', () => {
    // Homepage redesign: capstones are self-directed work. Only the PM Fellow request is
    // reviewed by a person, and that claim is about the portfolio, not a capstone.
    const claim = /capstone[^.]{0,80}\b(reviewed|graded|feedback|verified)\b/i
    for (const { rel, source } of marketingSources) {
      expect(source, `${rel} claims capstones are reviewed`).not.toMatch(claim)
    }
  })

  it('does not sell AI as a feature or mention interviews', () => {
    // Homepage redesign: no AI feature claims and no interview promises on the homepage.
    for (const { rel, source } of marketingSources) {
      expect(source, `${rel} mentions AI`).not.toMatch(/\bAI\b/)
      expect(source, `${rel} mentions interviews`).not.toMatch(/\binterview/i)
    }
  })

  it('names only capabilities that ship, and the outcome routes exist', () => {
    // The portfolio section names a public portfolio and a verifiable certificate; both
    // must correspond to real routes or the section is selling something absent.
    expect(existsSync(path.join(ROOT, 'app/(portfolio)/p/[username]/page.tsx'))).toBe(true)
    expect(existsSync(path.join(ROOT, 'app/verify/[certificateId]/page.tsx'))).toBe(true)

    // The learning loop names spaced repetition and streaks.
    expect(existsSync(path.join(ROOT, 'lib/srs.ts'))).toBe(true)
    expect(existsSync(path.join(ROOT, 'lib/streaks/streaks.ts'))).toBe(true)
  })
})

describe('Phase 0.C — proof-by-sample shows real content', () => {
  const source = code(read('components/marketing/sections/hero.tsx'))

  it('reads lesson text from compiled content rather than hardcoding an excerpt', () => {
    expect(source).toContain('fetchCompiledLesson')
    expect(source).toContain('fetchCurriculumData')
  })

  it('uses only the three lessons the academy route marks as public samples', () => {
    const ids = source.match(/const SAMPLE_LESSON_IDS = \[([^\]]+)\]/)?.[1] ?? ''
    const academy = code(read('app/(app)/academy/[moduleSlug]/[lessonId]/page.tsx'))

    for (const id of ['les_zoyq8a', 'les_prrl23', 'les_0q4aih']) {
      expect(ids, `${id} missing from the marketing sample list`).toContain(id)
      expect(academy, `${id} is not a public sample in the academy route`).toContain(id)
    }
  })

  it('links no lesson and draws no quiz when content is unavailable', () => {
    expect(source).toContain('if (!curriculum) return []')
    expect(source).toContain('return { title: lesson.title, slug: sample ? lesson.slug : null }')
    expect(source).toContain(': null,')
    expect(code(read('components/marketing/sections/product-window.tsx'))).toContain('...(quiz ?')
  })
})

describe('Phase 0.C — testimonials are real or absent', () => {
  const source = code(read('components/marketing/sections/published-testimonials.tsx'))

  it('reads approved rows from the feedback service instead of a literal array', () => {
    expect(source).toContain('TestimonialsService.getPublishedTestimonials')
    // A hardcoded quote array is exactly what the claims policy forbids.
    expect(source).not.toMatch(/quote:\s*['"]/)
    expect(source).not.toMatch(/author:\s*['"][A-Z]/)
  })

  it('renders nothing below a floor of three, so two quotes never pad the page', () => {
    expect(source).toContain('MINIMUM_TO_RENDER = 3')
    expect(source).toContain('< MINIMUM_TO_RENDER) return null')
  })
})

describe('Phase 0.C — design tokens replace ad-hoc hex', () => {
  it('the sections reworked in this phase carry no inline hex colours', () => {
    // `theme/tokens.ts` and `app/globals.css` are the single source of truth for colour.
    // CI already blocks the four brand hexes; this covers the neutrals the audit found
    // hardcoded across the hero, portfolio and final CTA (#70685A, #DED8CB, #F2EFE7).
    // Homepage redesign (changed deliberately): widened to every homepage section file
    // and the page itself.
    for (const rel of [...HOME_SECTION_FILES, PAGE, 'config/marketing.ts']) {
      const hexes = code(read(rel)).match(/#[0-9a-fA-F]{6}\b/g) ?? []
      expect(hexes, `${rel} hardcodes ${hexes.join(', ')}`).toEqual([])
    }
  })
})

describe('Phase 0.C — copy follows the house separator convention', () => {
  /**
   * Commit 4525e85 removed em dashes from user-facing copy across the product under the
   * stated intent "Remove emojis and AI em-dashes", and every pre-existing marketing
   * section has none. The convention had no enforcement, and the first draft of the
   * Phase 0.C sections reintroduced three of them, which only a manual read caught.
   *
   * Scoped to rendered copy in the marketing sections: comments are exempt, because the
   * repository's own documentation style uses em dashes throughout.
   */
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '')

  // Homepage redesign (changed deliberately): widened to every homepage section file
  // and the page itself.
  const HOMEPAGE_SECTIONS = [...HOME_SECTION_FILES, PAGE, 'config/marketing.ts']

  it.each(HOMEPAGE_SECTIONS)('%s uses no em dashes in rendered copy', (rel) => {
    const copy = stripComments(read(rel))
    const offenders = copy.split('\n').filter((line) => line.includes('—'))
    expect(offenders, `${rel} has em dashes in copy:\n${offenders.join('\n')}`).toEqual([])
  })
})

describe('Phase 0.C — accessibility and motion floors', () => {
  const sections = [
    ['components/marketing/sections/curriculum.tsx', 'curriculum-heading'],
    ['components/marketing/sections/portfolio.tsx', 'portfolio-heading'],
    ['components/marketing/sections/home-faq.tsx', 'faq-heading'],
    ['components/marketing/sections/published-testimonials.tsx', 'testimonials-heading'],
  ] as const

  it.each(sections)('%s labels its landmark with its own heading id', (rel, headingId) => {
    const source = read(rel)
    expect(source).toContain(`aria-labelledby="${headingId}"`)
    expect(source).toContain(`id="${headingId}"`)
  })

  it('the product window has tabs from Base UI, a visible focus ring and opt-out motion', () => {
    const source = code(read('components/marketing/sections/product-window.tsx'))
    expect(source).toContain('<Tabs.List')
    expect(source).toContain('focus-visible:ring-2')
    expect(source).toContain('motion-reduce:animate-none')
  })
})

describe('Homepage capstone list is the real nine, safely titled', () => {
  it('HOME_CAPSTONES lists nine capstones', () => {
    expect(HOME_CAPSTONES).toHaveLength(9)
  })

  it('no homepage capstone title mentions interviews or sells AI', () => {
    for (const capstone of HOME_CAPSTONES) {
      expect(capstone.title, `capstone ${capstone.number}`).not.toMatch(/interview|AI/i)
    }
  })

  it('capstone 9 is shown as the End-to-End Product Case Study', () => {
    const ninth = HOME_CAPSTONES.find((capstone) => capstone.number === 9)
    expect(ninth?.title).toBe('End-to-End Product Case Study')
  })
})
