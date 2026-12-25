/**
 * The server-rendered panes of the hero's product window. Kursi and Sample Learner are
 * made up; the lesson text is passed in from the compiled lesson.
 *
 * Titles here are paragraphs, not headings: they are a picture of the product under the h1.
 */

import { SkillRadarMini } from '@/components/marketing/site/skill-radar-mini'
import { SKILL_RADAR_DEMO } from '@/config/content'
import { HOME_CAPSTONES, KURSI_FUNNEL, SAMPLE_LEARNER_NAME, SAMPLE_PORTFOLIO_DOCS } from '@/config/marketing'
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
        <dl className="mt-7">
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

export function CapstonePane() {
  const funnel = KURSI_FUNNEL.map((step) => `${step.label} ${step.owners.toLocaleString('en-US')}`).join(', ')

  return (
    <>
      <p className={KICKER}>Capstone, {HOME_CAPSTONES[0].deliverableType}</p>
      <p className={cn(TITLE, 'max-w-[15em]')}>Owners finish setup, then never share their booking link</p>
      <div className="grid gap-[1.625rem] text-[1rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-12">
        <div>
          <p className={LABEL}>Problem statement</p>
          <p>
            2,600 owners added a service and opening hours. Only 1,040 shared the link customers book through. Of those
            who did, 75% had a booking within 14 days.
          </p>
          <div className="mt-6 max-md:hidden">
            <p className={LABEL}>Target segment</p>
            <p>Solo owners and small salons who set up on their own.</p>
          </div>
        </div>
        <div>
          <p className={cn(LABEL, 'mb-3.5')}>Kursi, from sign-up to 14 days</p>
          <div role="img" aria-label={`Funnel. ${funnel}.`} className="flex items-end gap-1.5 md:gap-2.5">
            {KURSI_FUNNEL.map((step) => (
              <div key={step.label} className="flex min-w-0 flex-1 flex-col gap-[0.4375rem]">
                <span className="text-[0.875rem] font-semibold tabular-nums">{step.owners.toLocaleString('en-US')}</span>
                <span
                  className={cn('block rounded-t-[5px]', 'highlight' in step ? 'bg-brand' : 'bg-brand/20')}
                  style={{ height: Math.round((step.owners / KURSI_FUNNEL[0].owners) * FUNNEL_HEIGHT) }}
                />
                <span className="min-h-[2.0625rem] text-[0.71875rem] leading-[1.3] text-ink-muted md:text-[0.78125rem]">
                  {step.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-[1.625rem] mb-1 max-w-[15em] font-display text-[1.1875rem] font-semibold leading-[1.35] tracking-[-0.022em] max-md:hidden">
            “Then it said share your link, and I thought, share it where?”
          </p>
          <p className={cn(KICKER, 'max-md:hidden')}>Salon owner, team of three</p>
        </div>
      </div>
    </>
  )
}

/** The three sample documents, on the window's portfolio tab and in the proof section. */
export function SampleDocs() {
  return (
    <ul>
      {SAMPLE_PORTFOLIO_DOCS.map((doc) => (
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
      <p className={TITLE}>{SAMPLE_LEARNER_NAME}</p>
      <div className="grid gap-[1.625rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-12">
        <div>
          <p className={LABEL}>Published documents</p>
          <SampleDocs />
        </div>
        <div className="grid place-items-center">
          <SkillRadarMini values={SKILL_RADAR_DEMO.after} className="h-auto w-full max-w-[35rem]" />
        </div>
      </div>
    </>
  )
}
