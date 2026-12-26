import { CARD_TITLE, CONTAINER, SECTION_LEAD, SECTION_TITLE } from '@/components/marketing/styles'
import { COURSE_TOTALS, COURSE_WORKLOAD_HOURS, MODULE_META, formatModuleHours } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'

/** The path from first lesson to published work, and the time it takes (server component). */
const STEPS = [
  { title: 'Read a lesson', text: 'With company examples and diagrams. Lesson 1 takes about 25 minutes.' },
  { title: 'Take the quiz', text: 'Every question explains its answer, so a wrong one still teaches you something.' },
  { title: 'Write the capstone', text: 'You get a brief, the data and a template. You write the document.' },
  { title: 'Publish it', text: 'It goes on your free public portfolio when you choose to publish it.' },
] as const

export function HowItWorksSection() {
  const { foundations } = MODULE_META

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      data-home-section="how-it-works"
      className={cn(CONTAINER, 'pt-14 md:pt-[clamp(6rem,11vw,10rem)]')}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-3.5">
        <h2 id="how-it-works-heading" className={SECTION_TITLE}>
          How it works
        </h2>
        <p className={cn(SECTION_LEAD, 'max-w-[25em] pb-1')}>
          Module 1 is {foundations.lessonCount} lessons, about {formatModuleHours(foundations.estimatedMinutes).replace('hrs', 'hours')}. The
          whole course is {COURSE_TOTALS.lessons} lessons, about {COURSE_WORKLOAD_HOURS} hours, at your own pace.
        </p>
      </div>
      <ol className="mt-8 grid gap-x-10 md:mt-[3.25rem] md:grid-cols-2 md:gap-y-10 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="border-t border-border pt-5 max-md:grid max-md:grid-cols-[1.75rem_minmax(0,1fr)] max-md:pb-4">
            <span aria-hidden="true" className="font-semibold text-primary">
              {i + 1}
            </span>
            <h3 className={cn(CARD_TITLE, 'md:mt-5')}>{step.title}</h3>
            <p className="col-start-2 mt-1.5 text-ink-muted text-pretty">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
