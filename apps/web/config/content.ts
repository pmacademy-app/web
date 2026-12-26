/**
 * Prodily marketing content — single source of truth.
 *
 * All copy is verbatim from Sprint 3: Content & Communication System.
 * Do NOT rewrite, paraphrase, or invent alternatives.
 */

import type {
  JourneyStage,
  FAQItem,
  SkillRadarDemoData,
} from '@/types'
import {
  COURSE_READING_HOURS,
  COURSE_TOTALS,
  COURSE_WORKLOAD_HOURS,
} from '@/lib/curriculum/module-meta'

/** Committed last-modified dates for static marketing pages (used in sitemap.xml) */
export const STATIC_PAGE_DATES: Record<string, string> = {
  home: '2026-11-12',
  curriculum: '2026-11-12',
  frameworks: '2026-11-12',
  glossary: '2026-11-15',
  readingList: '2026-12-26',
  faq: '2026-11-15',
  reviews: '2026-11-12',
  about: '2026-11-12',
  contact: '2026-11-12',
  privacy: '2026-10-31',
  terms: '2026-10-31',
}

// Module titles, order and study time live in lib/curriculum/module-meta.ts (MODULE_META).

// ─── Journey Stages (Sprint 2 §10) ───────────────────────────────────────────

export const JOURNEY_STAGES: JourneyStage[] = [
  {
    label: 'Beginner',
    description: 'Start with the language of product.',
    milestones: ['PM foundations', 'Product vocabulary', 'Core mental models'],
    cluster: 'strategy',
  },
  {
    label: 'Foundation',
    description: 'Understand users, problems, and opportunities.',
    milestones: ['User research', 'Problem framing', 'Opportunity briefs'],
    cluster: 'discovery',
  },
  {
    label: 'Execution',
    description: 'Turn product thinking into clear product work.',
    milestones: ['Writing PRDs', 'Roadmapping', 'Prioritization'],
    cluster: 'execution',
  },
  {
    label: 'Strategy',
    description: 'Make decisions with markets and business models in mind.',
    milestones: ['Market sizing', 'Positioning', 'Business models'],
    cluster: 'strategy',
  },
  {
    label: 'Leadership',
    description: 'Learn to align people around difficult decisions.',
    milestones: ['Stakeholder alignment', 'Influence without authority', 'Trade-off framing'],
    cluster: 'leadership',
  },
  {
    label: 'Career Ready',
    description: 'Bring your strongest work together into a portfolio.',
    milestones: ['Portfolio artifacts', 'Capstone case study', 'Public profile'],
    cluster: 'growth',
  },
]

// ─── FAQ (Sprint 3 §3) ────────────────────────────────────────────────────────

export const FAQ_ITEMS: FAQItem[] = [
  {
    question: 'Is Prodily really free?',
    answer:
      'Yes. The core 90-lesson curriculum is free, permanently. There are no paywalled lessons blocking the main learning path.',
  },
  {
    question: 'Do I need to already work in tech or product?',
    answer:
      'No. Prodily is built first for career switchers and people building product judgment from scratch. The curriculum starts with foundations and progresses from there.',
  },
  {
    question: 'Who is Prodily for?',
    answer:
      'It is built primarily for aspiring product managers, career switchers, students, and ambitious learners. It can also help founders, designers, engineers, analysts, and others who want stronger product judgment.',
  },
  {
    question: 'Do I need prior PM experience?',
    answer:
      'No. The curriculum starts with foundations and gradually moves into discovery, execution, strategy, leadership, and applied product work.',
  },
  {
    question: 'How long does it take?',
    answer:
      `The curriculum contains ${COURSE_TOTALS.lessons} lessons across nine modules. Reading takes about ${COURSE_READING_HOURS} hours; with quizzes and reflections, plan on about ${COURSE_WORKLOAD_HOURS} hours in total. You can move at your own pace; the structure is designed for steady progress rather than cramming.`,
  },
  {
    question: 'What will I build?',
    answer:
      "You'll work toward applied product artifacts such as PRDs, opportunity briefs, roadmaps, metrics work, strategy documents, and case studies.",
  },
  {
    question: 'Will it help me get a product job?',
    answer:
      'It gives you finished documents to show and talk through, and practice in the core parts of the job. We do not promise a job or an interview.',
  },
  {
    question: 'What is the public portfolio?',
    answer:
      'Your strongest completed work can be presented through a public profile that you can share with hiring managers, teammates, or on LinkedIn.',
  },
  {
    question: 'What is a PM Fellow?',
    answer:
      'A distinction for learners whose public portfolio we have reviewed. Publish at least one capstone, complete your portfolio profile, then request it in Settings. It is free, and it is not employment at Prodily or a job promise.',
  },
  {
    question: 'Is Prodily a certification program?',
    answer:
      'Prodily can issue completion credentials, but the focus is on building product judgment and tangible work. A credential should complement your portfolio, not replace it.',
  },
  {
    question: 'Does Prodily use AI to personalize learning?',
    answer:
      "No. Prodily's learning and progress systems are based on its structured curriculum, practice formats, and tracked activity rather than an AI-generated personalized learning path.",
  },
  {
    question: 'How do I get started?',
    answer:
      'Create a free account and start with the curriculum. You can begin with the first lesson and build from there.',
  },
]

// ─── Skill Radar Demo Data ────────────────────────────────────────────────────

export const SKILL_RADAR_DEMO: SkillRadarDemoData = {
  before: {
    discovery:  20,
    strategy:   15,
    design:     25,
    execution:  10,
    growth:     10,
    leadership: 15,
    technical:  20,
  },
  after: {
    discovery:  68,
    strategy:   62,
    design:     55,
    execution:  74,
    growth:     45,
    leadership: 50,
    technical:  40,
  },
}
