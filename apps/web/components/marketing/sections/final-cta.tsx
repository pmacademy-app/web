import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { CtaCard } from '@/components/marketing/site/page-parts'

/** Closing sky. Server component; the client code is the signup link. */
export function FinalCTASection() {
  return (
    <div id="final-cta" data-home-section="final-cta">
      <CtaCard headingId="cta-heading" title="Start your portfolio today" text="90 lessons, 9 capstones and your own public page, free.">
        <FinalCtaLink />
      </CtaCard>
    </div>
  )
}
