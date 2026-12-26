/**
 * The first few learners from /learners (server component).
 *
 * Real, listed learners only: below three it renders nothing. A failed read also renders
 * nothing, because the homepage must never fail for this list.
 */

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { LearnerRow } from '@/components/marketing/learner-row'
import { ARROW_NUDGE, CONTAINER, HAIRLINE_ROWS, LINK_QUIET, SCROLL_OFFSET, SECTION_GAP, SECTION_LEAD, SPLIT_TITLE } from '@/components/marketing/styles'
import { getDirectoryLearners } from '@/lib/portfolio/learner-directory'
import { cn } from '@/lib/utils'

const MINIMUM_TO_RENDER = 3
/** Phones show the first three. */
const SHOWN = 5

export async function LearnersSection() {
  const learners = await getDirectoryLearners().catch(() => [])
  if (learners.length < MINIMUM_TO_RENDER) return null

  return (
    <section
      id="learners"
      aria-labelledby="learners-heading"
      data-home-section="learners"
      className={cn(CONTAINER, SECTION_GAP, SCROLL_OFFSET, 'grid gap-8 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-12')}
    >
      <div>
        <h2 id="learners-heading" className={SPLIT_TITLE}>
          Learners on Prodily
        </h2>
        <p className={cn(SECTION_LEAD, 'mt-4')}>Ranked by level, badges and lessons finished. Open a name to see the portfolio.</p>
        <Link href="/learners" className={cn(LINK_QUIET, 'mt-4')}>
          View all {learners.length} learners
          <ArrowRight size={18} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </div>
      <ol className={cn(HAIRLINE_ROWS, 'max-md:[&>*:nth-child(3)]:border-b max-md:[&>*:nth-child(n+4)]:hidden')}>
        {learners.slice(0, SHOWN).map((learner, index) => (
          <LearnerRow key={learner.username} learner={learner} rank={index + 1} />
        ))}
      </ol>
    </section>
  )
}
