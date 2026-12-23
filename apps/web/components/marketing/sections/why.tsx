import { Model, type ModelName } from '@/components/marketing/site/art'
import { HeroCtaLink } from '@/components/marketing/sections/hero-cta'
import {
  BOX,
  BOX_HEAD,
  BOX_WRAP,
  EYEBROW,
  SCROLL_OFFSET,
  SECTION_GAP,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

/** Three ways to learn the job, in one row. The last one is ours. */
const OPTIONS: readonly { model: ModelName; text: string; ours?: boolean }[] = [
  { model: 'model-books', text: 'Self-study has no sequence' },
  { model: 'model-price', text: 'Bootcamps cost money' },
  { model: 'module-9', text: 'Prodily gives you the sequence and the work, free', ours: true },
]

/** Why Prodily: structure without the tuition. Server component. */
export function WhySection() {
  return (
    <section id="why" aria-labelledby="why-heading" data-home-section="why" className={cn(SECTION_GAP, SCROLL_OFFSET)}>
      <div className={BOX_WRAP}>
        <div className={BOX}>
          <div className={BOX_HEAD}>
            <div>
              <p className={EYEBROW}>Why Prodily</p>
              <h2 id="why-heading" className={cn(SECTION_TITLE, 'mt-3')}>
                Structure without the tuition
              </h2>
            </div>
            <HeroCtaLink location="why" className="max-sm:w-full" />
          </div>

          <ul className="grid gap-px border-t border-border bg-border lg:grid-cols-3">
            {OPTIONS.map((option) => (
              <li
                key={option.text}
                className={cn(
                  'flex min-w-0 items-center gap-5 p-5 sm:p-8 lg:min-h-[17rem] lg:flex-col lg:items-start lg:justify-between lg:gap-12',
                  option.ours ? 'bg-primary text-primary-foreground' : 'bg-surface text-foreground',
                )}
              >
                <Model name={option.model} size={72} className="max-sm:!size-14" />
                <p className="font-display text-[1.1875rem] font-extrabold leading-tight tracking-[-0.03em] text-balance sm:text-[1.625rem]">
                  {option.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
