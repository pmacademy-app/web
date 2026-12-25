/**
 * PM Fellow: what it is and how a learner asks for it (server component).
 *
 * Rules are in docs/PORTFOLIO.md, section 2, and ADR-011. Copy here must not call it a
 * certificate or a credential, and must not suggest a job at Prodily or anywhere else.
 * The three steps are the real eligibility list (lib/portfolio/portfolio-readiness.ts).
 */

import { AvatarFrame } from '@/components/avatar/AvatarFrame'
import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import {
  BUTTON_PRIMARY,
  CARD_TITLE,
  CONTAINER,
  HAIRLINE_ROWS,
  SCROLL_OFFSET,
  SECTION_LEAD,
  SECTION_TITLE,
  SHEET,
} from '@/components/marketing/styles'
import { SAMPLE_LEARNER_NAME } from '@/config/marketing'
import { resolveFrame } from '@/lib/avatar/frames'
import { cn } from '@/lib/utils'

const STEPS = [
  { title: 'Publish a capstone', text: 'At least one, on your public portfolio.' },
  { title: 'Complete your profile', text: 'Name, photo, bio and one professional link.' },
  { title: 'Request it in Settings', text: 'We review your portfolio and your work.' },
] as const

const INITIALS = SAMPLE_LEARNER_NAME.split(' ')
  .map((word) => word[0])
  .join('')

export function FellowSection() {
  return (
    <section
      id="fellow"
      aria-labelledby="fellow-heading"
      data-home-section="fellow"
      className={cn(
        CONTAINER,
        SCROLL_OFFSET,
        'grid items-center gap-9 pt-24 md:grid-cols-2 md:gap-12 md:pt-[clamp(6rem,11vw,10rem)] lg:gap-20',
      )}
    >
      <div className="min-w-0">
        <h2 id="fellow-heading" className={SECTION_TITLE}>
          Become a PM Fellow
        </h2>
        <p className={cn(SECTION_LEAD, 'mt-3.5')}>A distinction for learners whose public portfolio we have reviewed.</p>
        <ol className={cn('mt-8', HAIRLINE_ROWS)}>
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-5 py-5">
              <span aria-hidden="true" className="w-4 shrink-0 pt-0.5 font-semibold text-primary">
                {index + 1}
              </span>
              <div>
                <h3 className={CARD_TITLE}>{step.title}</h3>
                <p className="mt-0.5 text-ink-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex">
          <FinalCtaLink
            location="fellow"
            signedInLabel="Check if you are ready"
            signedInPath="/settings?tab=portfolio"
            className={cn(BUTTON_PRIMARY, 'max-sm:w-full')}
          />
        </div>
        <p className="mt-4 text-[0.9375rem] text-ink-muted">Free to request. It is not a job at Prodily.</p>
      </div>

      <div className="bg-sky-tall grid place-items-center rounded-[1.25rem] px-5 py-14 md:min-h-[32rem] md:rounded-[1.625rem] lg:px-10">
        <div className={cn(SHEET, 'w-full max-w-[21rem] px-6 py-9 text-center')}>
          <AvatarFrame size={112} motion="quiet" frame={resolveFrame({ totalXp: 0, currentStreak: 0, isFellow: true })}>
            <span aria-hidden="true" className="grid size-full place-items-center rounded-full bg-primary-soft font-display text-[1.75rem] font-bold text-primary">
              {INITIALS}
            </span>
          </AvatarFrame>
          <p className="mt-5 font-display text-[1.6875rem] font-semibold leading-[1.15] tracking-[-0.022em]">{SAMPLE_LEARNER_NAME}</p>
          <p className="mt-2 text-[1rem] font-medium text-primary">Product Management Fellow at Prodily</p>
          <p className="mt-5 border-t border-border pt-5 text-[0.9375rem] text-ink-muted">Shown at the top of your public portfolio</p>
        </div>
      </div>
    </section>
  )
}
