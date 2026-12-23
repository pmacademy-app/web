import { ArrowRight } from 'lucide-react'

import { CurriculumViewTracker } from '@/components/marketing/sections/curriculum-view-tracker'
import { CapstoneDoc } from '@/components/marketing/site/capstone-doc'
import { PathSwitcher } from '@/components/marketing/site/switchers'
import {
  ARROW_NUDGE,
  BOX,
  EYEBROW,
  LINK_QUIET,
  SCROLL_OFFSET,
  SECTION_GAP,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { HOME_CAPSTONES, padIndex } from '@/config/marketing'
import { cn } from '@/lib/utils'

/**
 * The path: nine modules, and the document each one ends in.
 *
 * Server component. The modules take turns every two seconds and each brings its capstone
 * onto the stack; `PathSwitcher` only decides which one is showing. Module and capstone
 * titles come from the curriculum config, so the list cannot drift from the course.
 */
export function CurriculumSection() {
  return (
    <section
      id="curriculum"
      aria-labelledby="curriculum-heading"
      data-home-section="curriculum"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={cn(BOX, 'mx-2 sm:mx-3 min-[1500px]:mx-auto min-[1500px]:max-w-[92rem]')}>
        <CurriculumViewTracker />
        <PathSwitcher
          steps={HOME_CAPSTONES.map((capstone) => ({
            index: padIndex(capstone.number),
            title: capstone.moduleTitle,
            capstone: capstone.title,
            color: `var(--color-skill-${capstone.skill})`,
          }))}
          documents={HOME_CAPSTONES.map((capstone) => (
            <CapstoneDoc key={capstone.number} n={capstone.number} />
          ))}
          intro={
            <>
              <p className={EYEBROW}>The path</p>
              <h2 id="curriculum-heading" className={cn(SECTION_TITLE, 'mt-3')}>
                From first principles to a full case study
              </h2>
            </>
          }
          footer={
            <TrackedLink
              href="/curriculum"
              event="home_secondary_cta_click"
              args={{ location: 'curriculum', target: 'curriculum' }}
              className={cn(LINK_QUIET, 'mt-2 self-start lg:mt-5 lg:ml-7')}
            >
              See every lesson
              <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
            </TrackedLink>
          }
        />
      </div>
    </section>
  )
}
