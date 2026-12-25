import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE } from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'

/** Closing sky. Server component; the client code is the two tracked links. */
export function FinalCTASection() {
  return (
    <div id="final-cta" data-home-section="final-cta">
      <CtaCard headingId="cta-heading" title="Start with lesson 1" text="It takes about 25 minutes and needs no account.">
        <TrackedLink
          href="/lessons/lesson-001"
          event="home_secondary_cta_click"
          args={{ location: 'final_cta', target: 'sample_lesson' }}
          className={BUTTON_WHITE}
        >
          Read lesson 1
        </TrackedLink>
        <FinalCtaLink label="Create a free account" className={BUTTON_GLASS} />
      </CtaCard>
    </div>
  )
}
