import { ArrowRight } from 'lucide-react'

import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { Landscape } from '@/components/marketing/site/art'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { ARROW_NUDGE, BUTTON_SECONDARY, DISPLAY_TITLE, SCROLL_OFFSET, SECTION_GAP } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

/** The evening sky of the landscape, so the card and the picture meet without an edge. */
const DUSK_SKY = 'bg-[color-mix(in_srgb,var(--color-accent)_22%,var(--color-surface-muted))]'

/**
 * Closing card: the brand line over the end of the path at sunset. Server component; the
 * client code is the signup link and one tracked link.
 */
export function FinalCTASection() {
  return (
    <section
      id="final-cta"
      aria-labelledby="cta-heading"
      data-home-section="final-cta"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div
        className={cn(
          DUSK_SKY,
          'relative mx-2 overflow-hidden rounded-[1.375rem] sm:mx-3 sm:rounded-[1.75rem]',
        )}
      >
        <div className="relative z-10 px-5 pt-14 text-center sm:pt-24">
          <h2 id="cta-heading" className={cn(DISPLAY_TITLE, 'text-[clamp(2.75rem,5.6vw,5.125rem)] leading-[1.02]')}>
            <span className="block">Learn product.</span>
            <span className="block">Build the work.</span>
            <span className="block">Show the proof.</span>
          </h2>
          <p className="mt-5 text-balance text-[1.0625rem] font-medium text-foreground/80 sm:text-[1.1875rem]">
            Start your portfolio today. Free. No trial, no card.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
            <FinalCtaLink />
            <TrackedLink
              href="/lessons/lesson-001"
              event="home_secondary_cta_click"
              args={{ location: 'final_cta', target: 'sample_lesson' }}
              className={BUTTON_SECONDARY}
            >
              Read the first lesson
              <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
            </TrackedLink>
          </div>
        </div>

        <div className="relative mt-4 h-72 [mask-image:linear-gradient(to_bottom,transparent,black_22%)] sm:h-[max(26rem,43vw)]">
          <Landscape name="sunset" className="object-[58%_50%]" />
        </div>
      </div>
    </section>
  )
}
