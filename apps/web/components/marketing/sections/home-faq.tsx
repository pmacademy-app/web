import { FaqRow } from '@/components/marketing/site/page-parts'
import { CONTAINER, HAIRLINE_ROWS, LINK_TEXT, SCROLL_OFFSET, SECTION_TITLE } from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { FAQ_ITEMS } from '@/config/content'
import { cn } from '@/lib/utils'
import type { FAQItem } from '@/types'

/**
 * Short homepage FAQ (server component).
 *
 * Reuses existing answers from FAQ_ITEMS, picked by question text, and writes none of its
 * own. Only questions the page does not already answer. Native <details>/<summary>
 * (FaqRow), so keyboard and screen-reader support come from the browser. The curriculum
 * link keeps the `check_it_yourself` analytics location.
 */

const HOME_FAQ_QUESTIONS = [
  'Is Prodily really free?',
  'Do I need prior PM experience?',
  'How long does it take?',
  'Will it help me get a product job?',
  'Is Prodily a certification program?',
] as const

export const HOME_FAQ_ITEMS: FAQItem[] = HOME_FAQ_QUESTIONS.map((question) =>
  FAQ_ITEMS.find((item) => item.question === question),
).filter((item): item is FAQItem => item !== undefined)

export function HomeFaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      data-home-section="faq"
      className={cn(
        CONTAINER,
        SCROLL_OFFSET,
        'grid gap-6 pt-14 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-12 md:pt-[clamp(6rem,11vw,10rem)] md:pb-10',
      )}
    >
      <div>
        <h2 id="faq-heading" className={SECTION_TITLE}>
          Questions
        </h2>
        <p className="mt-3 text-[0.9375rem] text-ink-muted max-md:hidden">
          Lesson 1 is open to everyone.{' '}
          <TrackedLink
            href="/curriculum"
            event="home_secondary_cta_click"
            args={{ location: 'check_it_yourself', target: 'curriculum' }}
            className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}
          >
            Browse the curriculum
          </TrackedLink>
        </p>
      </div>
      <div className={cn('min-w-0', HAIRLINE_ROWS)}>
        {HOME_FAQ_ITEMS.map((item) => (
          <FaqRow key={item.question} question={item.question}>
            {item.answer}
          </FaqRow>
        ))}
      </div>
    </section>
  )
}
