import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'

import { TrackedLink } from '@/components/marketing/tracked-link'
import {
  ARROW_NUDGE,
  BOX,
  BOX_WRAP,
  EYEBROW,
  LINK_QUIET,
  SCROLL_OFFSET,
  SECTION_GAP,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { FAQ_ITEMS } from '@/config/content'
import { cn } from '@/lib/utils'
import type { FAQItem } from '@/types'

/**
 * Short homepage FAQ (server component).
 *
 * Reuses existing answers from FAQ_ITEMS, picked by question text, and writes none of its
 * own. Only questions the page does not already answer: "What will I build?", "What is
 * the public portfolio?" and "How long does it take?" would repeat other sections. The
 * certification question stays off too.
 *
 * Native <details>/<summary>, so keyboard and screen-reader support come from the
 * browser. The curriculum link keeps the `check_it_yourself` analytics location. The
 * sample portfolio link returns once the exemplar portfolio is finished (see
 * SAMPLE_PORTFOLIO_PATH in config/marketing.ts).
 */

const HOME_FAQ_QUESTIONS = [
  'Is Prodily really free?',
  'Who is Prodily for?',
  'Do I need prior PM experience?',
  'How do I get started?',
] as const

export const HOME_FAQ_ITEMS: FAQItem[] = HOME_FAQ_QUESTIONS.map((question) =>
  FAQ_ITEMS.find((item) => item.question === question),
).filter((item): item is FAQItem => item !== undefined)

export function HomeFaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-heading" data-home-section="faq" className={cn(SECTION_GAP, SCROLL_OFFSET)}>
      <div className={BOX_WRAP}>
        <div className={cn(BOX, 'grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]')}>
          <div className="flex flex-col p-6 pb-2 sm:p-8 sm:pb-3 lg:p-12">
            <p className={EYEBROW}>FAQ</p>
            <h2 id="faq-heading" className={cn(SECTION_TITLE, 'mt-3')}>
              Questions
            </h2>
            <Link href="/faq" className={cn(LINK_QUIET, 'mt-3 self-start')}>
              See all questions
              <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
            </Link>
            <p className="mt-2 text-[0.9375rem] text-ink-muted lg:mt-auto">
              Lesson previews are public.{' '}
              <TrackedLink
                href="/curriculum"
                event="home_secondary_cta_click"
                args={{ location: 'check_it_yourself', target: 'curriculum' }}
                className="inline-flex min-h-11 items-center rounded-sm font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Browse the curriculum
              </TrackedLink>
            </p>
          </div>

          <div className="min-w-0 divide-y divide-border px-6 pb-4 sm:px-8 lg:border-l lg:border-border lg:px-12 lg:py-7">
            {HOME_FAQ_ITEMS.map((item) => (
              <details key={item.question} className="group">
                <summary
                  className="
                    flex min-h-[4.75rem] cursor-pointer list-none items-center justify-between gap-6 py-4
                    font-display text-[1.125rem] font-bold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.25rem]
                    [&::-webkit-details-marker]:hidden
                    rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface
                  "
                >
                  {item.question}
                  <Plus
                    size={20}
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-200 ease-out-quint group-open:rotate-45 motion-reduce:transition-none"
                  />
                </summary>
                <p className="max-w-[60ch] pb-6 pr-8 text-body leading-relaxed text-ink-muted text-pretty">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
