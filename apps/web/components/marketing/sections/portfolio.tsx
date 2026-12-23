/**
 * Public portfolio: what a learner can show at the end (server component).
 *
 * Five capstone documents take turns inside a drawn portfolio page. `PortfolioSwitcher`
 * decides which one is open; the documents themselves are rendered here. The address and
 * the learner name are placeholders on purpose, so the page never reads as a real
 * person's portfolio. The link to the exemplar portfolio is held back until it is
 * finished (SAMPLE_PORTFOLIO_PATH in config/marketing.ts).
 *
 * Copy rule for this file: capstones are deliverables the learner writes to a brief and
 * chooses to publish. Nothing here may describe them as checked, scored or marked.
 */

import { HeroCtaLink } from '@/components/marketing/sections/hero-cta'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { CapstoneDoc } from '@/components/marketing/site/capstone-doc'
import { PortfolioSwitcher } from '@/components/marketing/site/switchers'
import { BOX, BOX_WRAP, EYEBROW, SCROLL_OFFSET, SECTION_GAP, SECTION_TITLE } from '@/components/marketing/styles'
import { HOME_CAPSTONES, SAMPLE_LEARNER_NAME } from '@/config/marketing'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** Short tab names for the first five capstones. */
const TAB_LABELS = ['Opportunity Brief', 'Research Plan', 'UX Design Spec', 'Roadmap', 'Experiment Spec'] as const

export function PortfolioSection() {
  const capstones = HOME_CAPSTONES.slice(0, TAB_LABELS.length)

  return (
    <section
      id="portfolio"
      aria-labelledby="portfolio-heading"
      data-home-section="proof"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={BOX_WRAP}>
        <div className={BOX}>
          <PortfolioSwitcher
            address={`${BRAND.domain}/p/your-name`}
            learnerName={SAMPLE_LEARNER_NAME}
            tabs={capstones.map((capstone, i) => ({
              label: TAB_LABELS[i],
              color: `var(--color-skill-${capstone.skill})`,
              icon: <Model name={moduleModel(capstone.number)} size={36} />,
              panel: (
                <>
                  <p className={EYEBROW}>Module {capstone.number} capstone</p>
                  <h3 className="mt-2 min-h-[2.4em] font-display text-[1.25rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground text-balance sm:text-[1.5rem]">
                    {capstone.title}
                  </h3>
                  <CapstoneDoc n={capstone.number} className="mt-4 border border-border" />
                </>
              ),
            }))}
            intro={
              <>
                <p className={EYEBROW}>Public portfolio</p>
                <h2 id="portfolio-heading" className={cn(SECTION_TITLE, 'mt-3')}>
                  Finish with work you can show
                </h2>
                <p className="mt-4 text-body-lg text-ink-muted">One link. No login to view.</p>
              </>
            }
            footer={<HeroCtaLink location="portfolio" className="max-sm:flex-1" />}
          />
        </div>
      </div>
    </section>
  )
}
