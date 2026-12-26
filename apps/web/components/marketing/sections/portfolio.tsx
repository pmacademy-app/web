/**
 * The free public portfolio, and one line on the certificate (server component).
 *
 * The learner on the page is made up (config/marketing.ts). The link to the exemplar
 * portfolio is held back until it is finished.
 *
 * Copy rule for this file: capstones are deliverables the learner writes to a brief and
 * chooses to publish. Nothing here may describe them as checked, scored or marked.
 */

import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { ExampleDocs } from '@/components/marketing/sections/hero-panes'
import { BUTTON_PRIMARY, CONTAINER, SCROLL_OFFSET, SECTION_LEAD, SECTION_TITLE, SHEET, TINT_PANEL } from '@/components/marketing/styles'
import { EXAMPLE_LEARNER_NAME } from '@/config/marketing'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

export function PortfolioSection() {
  return (
    <section
      id="portfolio"
      aria-labelledby="portfolio-heading"
      data-home-section="proof"
      className={cn(CONTAINER, SCROLL_OFFSET, 'pt-14 md:pt-[clamp(6rem,11vw,10rem)]')}
    >
      <div className={cn(TINT_PANEL, 'grid items-center gap-10 px-6 py-9 md:grid-cols-2 md:gap-12 md:px-10 md:py-16 lg:gap-20 lg:px-16')}>
        <div className="min-w-0">
          <h2 id="portfolio-heading" className={SECTION_TITLE}>
            Your free public portfolio
          </h2>
          <p className={cn(SECTION_LEAD, 'mt-4')}>
            One link to send to a hiring manager or add to LinkedIn. It shows the capstones you publish, your skill radar and your links. No
            login to view.
          </p>
          <div className="mt-7 flex">
            <FinalCtaLink
              location="portfolio"
              signedInLabel="Edit your portfolio"
              signedInPath="/settings?tab=portfolio"
              className={cn(BUTTON_PRIMARY, 'max-sm:w-full')}
            />
          </div>
          <p className="mt-6 text-[0.9375rem] text-ink-muted">Finish all 90 lessons and you also get a certificate anyone can check.</p>
        </div>
        {/* Left off phones: the hero's Portfolio tab shows the same page. */}
        <div className={cn(SHEET, 'max-md:hidden w-full min-w-0 px-6 pt-[1.375rem] pb-2.5 md:px-9 md:pt-8 md:pb-5')}>
          <p className="text-[0.875rem] text-ink-muted">{BRAND.domain}/p/your-name</p>
          <p className="mt-1 mb-6 font-display text-[1.875rem] font-semibold leading-[1.15] tracking-[-0.022em]">{EXAMPLE_LEARNER_NAME}</p>
          <ExampleDocs />
        </div>
      </div>
    </section>
  )
}
