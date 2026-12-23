import { BOX, BOX_WRAP, EYEBROW, SCROLL_OFFSET, SECTION_GAP, SECTION_TITLE, skillAccent } from '@/components/marketing/styles'
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'
import { SKILL_CLUSTER_IDS } from '@/lib/skillRadar'
import { cn } from '@/lib/utils'

/**
 * What is inside, as five large figures (server component).
 *
 * Lessons, modules and skills are read from the curriculum. "500+" is the one learner
 * count the owner allows on the site; do not add another or make it more exact.
 */
const FACTS = [
  { value: String(COURSE_TOTALS.lessons), label: 'Lessons, in order', text: 'From first principles to a full case study', skill: 'growth' },
  { value: String(COURSE_TOTALS.modules), label: 'Capstones', text: 'Each module ends in a document you write and keep', skill: 'leadership' },
  { value: String(SKILL_CLUSTER_IDS.length), label: 'Skills, one radar', text: 'It updates as you learn and shows what to work on next', skill: 'design' },
  { value: '500+', label: 'Learners on Prodily', text: 'Short reviews and streaks bring you back', skill: 'execution' },
  { value: 'Free', label: 'Permanently', text: 'No trial, no card', skill: 'strategy' },
] as const

export function FactsSection() {
  return (
    <section
      id="inside"
      aria-labelledby="inside-heading"
      data-home-section="facts"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={cn(BOX_WRAP, 'max-w-[1064px]')}>
        <div className={BOX}>
          <div className="p-6 sm:p-8 lg:p-12">
            <p className={EYEBROW}>What is inside</p>
            <h2 id="inside-heading" className={cn(SECTION_TITLE, 'mt-3 max-w-[16ch]')}>
              A full course, with proof at the end
            </h2>
          </div>
          <dl>
            {FACTS.map((fact) => (
              <div
                key={fact.label}
                style={skillAccent(fact.skill)}
                className="grid grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-x-4 border-t border-border px-6 py-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-8 sm:px-8 sm:py-8 lg:px-12"
              >
                {/* The term comes first for assistive technology; the figure leads on screen. */}
                <dt className={cn(EYEBROW, 'text-tint col-start-2 row-start-1')}>{fact.label}</dt>
                <dd className="text-tint col-start-1 row-span-2 row-start-1 font-display text-[2.375rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[4.5rem]">
                  {fact.value}
                </dd>
                <dd className="col-start-2 row-start-2 mt-1.5 font-display text-[1.125rem] font-bold leading-snug tracking-[-0.025em] text-foreground text-pretty sm:text-[1.625rem]">
                  {fact.text}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
