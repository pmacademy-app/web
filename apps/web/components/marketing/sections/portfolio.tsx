/**
 * The proof: the public portfolio and the certificate (server component).
 *
 * The address and the learner name are placeholders on purpose, so the page never reads
 * as a real person's portfolio. The link to the exemplar portfolio is held back until it
 * is finished (see config/marketing.ts). The certificate link opens the exported sample
 * render, which carries no verification link because a sample has nothing to verify.
 *
 * Copy rule for this file: capstones are deliverables the learner writes to a brief and
 * chooses to publish. Nothing here may describe them as checked, scored or marked.
 */

import { BrandLogo } from '@/components/brand/BrandLogo'
import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { SampleDocs } from '@/components/marketing/sections/hero-panes'
import {
  BUTTON_PRIMARY,
  CARD_TITLE,
  CONTAINER,
  LINK_TEXT,
  SCROLL_OFFSET,
  SECTION_LEAD,
  SECTION_TITLE,
  SHEET,
  TINT_PANEL,
} from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { SAMPLE_CERTIFICATE_SRC, SAMPLE_LEARNER_NAME } from '@/config/marketing'
import { BRAND } from '@/lib/brand'
import { CERTIFICATE_COMPLETION_STATEMENT } from '@/lib/certificates/presentation'
import { cn } from '@/lib/utils'

const STAGE = 'grid flex-1 place-items-center px-4 pt-7 pb-2 md:px-10 md:pt-[3.25rem] md:pb-4'
const TEXT = 'px-6 py-5 md:px-10 md:py-[1.625rem]'

export function PortfolioSection() {
  return (
    <section
      id="portfolio"
      aria-labelledby="portfolio-heading"
      data-home-section="proof"
      className={cn(CONTAINER, SCROLL_OFFSET, 'pt-24 md:pt-[clamp(6rem,11vw,10rem)]')}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-3.5">
        <h2 id="portfolio-heading" className={SECTION_TITLE}>
          Your free public portfolio
        </h2>
        <p className={cn(SECTION_LEAD, 'max-w-[22em] pb-1')}>Every learner gets a page to send to a hiring manager or add to LinkedIn.</p>
      </div>

      <div className="mt-8 grid gap-5 md:mt-[3.25rem] md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <article className={cn(TINT_PANEL, 'flex flex-col')}>
          <div className={STAGE}>
            <div className={cn(SHEET, 'w-full max-w-[32.5rem] px-6 pt-[1.375rem] pb-2.5 md:px-9 md:pt-8 md:pb-5')}>
              <p className="text-[0.875rem] text-ink-muted">{BRAND.domain}/p/your-name</p>
              <p className="mt-1 mb-6 font-display text-[1.875rem] font-semibold leading-[1.15] tracking-[-0.022em]">
                {SAMPLE_LEARNER_NAME}
              </p>
              <SampleDocs />
            </div>
          </div>
          <div className={TEXT}>
            <h3 className={CARD_TITLE}>One link, no login to view</h3>
            <p className="mt-0.5 text-ink-muted">
              It shows the capstones you publish, your skill radar, your progress and your links.
            </p>
            <div className="mt-5 flex">
              <FinalCtaLink
                location="portfolio"
                label="Create your portfolio"
                signedInLabel="Edit your portfolio"
                signedInPath="/settings?tab=portfolio"
                className={cn(BUTTON_PRIMARY, 'max-sm:w-full')}
              />
            </div>
          </div>
        </article>

        <article className={cn(TINT_PANEL, 'flex flex-col')}>
          <div className={STAGE}>
            <div className={cn(SHEET, 'relative w-full max-w-[19.375rem] overflow-hidden px-8 pt-9 pb-[5.25rem]')}>
              <BrandLogo variant="mark" size="sm" />
              <p className="mt-[1.625rem] text-[0.875rem] text-ink-muted">Certificate of completion</p>
              <p className="mt-1 mb-2.5 font-display text-[1.6875rem] font-semibold leading-[1.15] tracking-[-0.022em]">
                {SAMPLE_LEARNER_NAME}
              </p>
              <p className="text-[0.875rem] leading-normal text-ink-muted">{CERTIFICATE_COMPLETION_STATEMENT}</p>
              <div aria-hidden="true" className="bg-sky-tall absolute inset-x-0 bottom-0 h-11 bg-[position:50%_88%]" />
            </div>
          </div>
          <div className={TEXT}>
            <h3 className={CARD_TITLE}>A certificate anyone can check</h3>
            <p className="mt-0.5 text-ink-muted">Add it to LinkedIn when you finish.</p>
            <TrackedLink
              href={SAMPLE_CERTIFICATE_SRC}
              event="home_secondary_cta_click"
              args={{ location: 'proof', target: 'verify_certificate' }}
              prefetch={false}
              className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}
            >
              See the certificate
            </TrackedLink>
          </div>
        </article>
      </div>
    </section>
  )
}
