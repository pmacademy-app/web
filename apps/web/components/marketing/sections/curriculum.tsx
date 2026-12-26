import { CurriculumViewTracker } from '@/components/marketing/sections/curriculum-view-tracker'
import { ModulePicker } from '@/components/marketing/sections/module-picker'
import { CONTAINER, LINK_TEXT, SCROLL_OFFSET, SECTION_LEAD, SECTION_TITLE } from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { HOME_CAPSTONES } from '@/config/marketing'
import { cn } from '@/lib/utils'

/**
 * The path: nine modules, and the document each one ends in.
 *
 * Server component. `ModulePicker` shows the capstone of the module the visitor picks.
 * Module and capstone names, one-line briefs and section names come from the curriculum
 * config, so the list cannot drift from the course.
 */
export function CurriculumSection() {
  return (
    <section
      id="curriculum"
      aria-labelledby="curriculum-heading"
      data-home-section="curriculum"
      className={cn(CONTAINER, SCROLL_OFFSET, 'pt-24 md:pt-[clamp(6rem,11vw,10rem)]')}
    >
      <CurriculumViewTracker />
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-3.5">
        <h2 id="curriculum-heading" className={SECTION_TITLE}>
          Build the work
        </h2>
        <p className={cn(SECTION_LEAD, 'max-w-[22em] pb-1')}>
          Each of the nine modules ends in a document you write yourself.
        </p>
      </div>

      <ModulePicker
        modules={HOME_CAPSTONES.map((capstone) => ({
          number: capstone.number,
          title: capstone.moduleTitle,
          document: capstone.deliverableType,
          line: capstone.tagline,
          sections: capstone.sections,
        }))}
      />

      <TrackedLink
        href="/curriculum"
        event="home_secondary_cta_click"
        args={{ location: 'curriculum', target: 'curriculum' }}
        className={cn(LINK_TEXT, 'mt-5 inline-flex min-h-11 items-center')}
      >
        See all 90 lessons
      </TrackedLink>
    </section>
  )
}
