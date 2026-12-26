/**
 * The server-rendered panes of the hero's product window. The example document and learner
 * are made up (config/marketing.ts); the lesson text comes from the compiled lesson.
 *
 * Titles here are paragraphs, not headings: they are a picture of the product under the h1.
 */

import { LINK_TEXT } from '@/components/marketing/styles'
import { SkillRadarMini } from '@/components/marketing/site/skill-radar-mini'
import { SKILL_RADAR_DEMO } from '@/config/content'
import { EXAMPLE_BRIEF, EXAMPLE_FUNNEL, EXAMPLE_LEARNER_NAME, EXAMPLE_PORTFOLIO_DOCS, HOME_CAPSTONES } from '@/config/marketing'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

const KICKER = 'text-[0.875rem] text-ink-muted'
const TITLE =
  'mt-1.5 mb-[1.125rem] font-display text-[clamp(1.5625rem,2.5vw,2.125rem)] font-bold leading-[1.16] tracking-[-0.032em] text-balance md:mb-6'
const LABEL = 'mb-1.5 text-[0.875rem] font-semibold'
const WHY = ['Why', 'What', 'So what']

export function LessonPane({
  title,
  minutes,
  summary,
  questions,
}: {
  title: string
  minutes?: number
  summary: string | null
  questions: string[]
}) {
  return (
    <>
      <p className={KICKER}>Lesson 1{minutes ? `, ${minutes} min read` : ''}</p>
      <p className={TITLE}>{title}</p>
      {summary ? <p className="max-w-[33em] text-[1.0625rem] leading-relaxed md:text-[1.1875rem]">{summary}</p> : null}
      {questions.length === WHY.length ? (
        <dl className="mt-7 max-md:hidden">
          {questions.map((question, i) => (
            <div key={question} className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-3 border-t border-border py-4">
              <dt className="font-semibold text-primary">{WHY[i]}</dt>
              <dd className="font-medium">{question}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  )
}

/** Bar height in px for the largest step of the funnel. */
const FUNNEL_HEIGHT = 160

export function ExampleFunnel() {
  const funnel = EXAMPLE_FUNNEL.map((step) => `${step.label} ${step.groups.toLocaleString('en-US')}`).join(', ')

  return (
    <div role="img" aria-label={`Funnel. ${funnel}.`} className="flex items-end gap-1.5 md:gap-2.5">
      {EXAMPLE_FUNNEL.map((step) => (
        <div key={step.label} className="flex min-w-0 flex-1 flex-col gap-[0.4375rem]">
          <span className="text-[0.875rem] font-semibold tabular-nums">{step.groups.toLocaleString('en-US')}</span>
          <span
            className={cn('block rounded-t-[5px]', 'highlight' in step ? 'bg-brand' : 'bg-brand/20')}
            style={{ height: Math.round((step.groups / EXAMPLE_FUNNEL[0].groups) * FUNNEL_HEIGHT) }}
          />
          <span className="min-h-[2.0625rem] text-[0.75rem] leading-[1.3] text-ink-muted md:text-[0.78125rem]">{step.label}</span>
        </div>
      ))}
    </div>
  )
}

export function CapstonePane() {
  return (
    <>
      <p className={KICKER}>Module 1 capstone, {HOME_CAPSTONES[0].deliverableType}</p>
      <p className={cn(TITLE, 'max-w-[17em]')}>{EXAMPLE_BRIEF.title}</p>
      <div className="grid gap-[1.625rem] text-[1rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-12">
        <div>
          <p className={LABEL}>Problem statement</p>
          <p>{EXAMPLE_BRIEF.problem}</p>
          <a href="#example" className={cn(LINK_TEXT, 'mt-3 inline-flex min-h-11 items-center')}>
            Read the rest
          </a>
        </div>
        <div>
          <p className={cn(LABEL, 'mb-3.5')}>A bill splitting app, first month</p>
          <ExampleFunnel />
        </div>
      </div>
    </>
  )
}

/** The example documents, on the window's portfolio tab and in the portfolio section. */
export function ExampleDocs() {
  return (
    <ul>
      {EXAMPLE_PORTFOLIO_DOCS.map((doc) => (
        <li key={doc.title} className="border-t border-border py-[0.9375rem]">
          <span className="block text-[1.03125rem] font-semibold leading-[1.35]">{doc.title}</span>
          <span className="block text-[0.90625rem] text-ink-muted">{doc.about}</span>
        </li>
      ))}
    </ul>
  )
}

export function PortfolioPane() {
  return (
    <>
      <p className={KICKER}>{BRAND.domain}/p/your-name</p>
      <p className={TITLE}>{EXAMPLE_LEARNER_NAME}</p>
      <div className="grid gap-[1.625rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-12">
        <div>
          <p className={LABEL}>Published documents</p>
          <ExampleDocs />
        </div>
        <div className="grid place-items-center">
          <SkillRadarMini values={SKILL_RADAR_DEMO.after} className="h-auto w-full max-w-[35rem]" />
        </div>
      </div>
    </>
  )
}
