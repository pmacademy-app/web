/**
 * Landing page hero (server component).
 *
 * One rounded card: the headline sits on the clear sky of the clay landscape, the path
 * with its nine stands fills the lower half, and the nine modules pass along the bottom
 * edge from right to left. On a phone the picture moves under the copy.
 *
 * ## The headline deliberately does not fade
 *
 * An element at `opacity: 0` is not eligible to be the Largest Contentful Paint, so the
 * headline and sub animate transform only (ENTER_OPAQUE), which paints them opaque on the
 * first frame. The landscape is preloaded.
 */

import { ArrowRight, Pause, Play } from 'lucide-react'

import { HeroCtaLink } from '@/components/marketing/sections/hero-cta'
import { Landscape } from '@/components/marketing/site/art'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { ARROW_NUDGE, BUTTON_SECONDARY, DISPLAY_TITLE } from '@/components/marketing/styles'
import { padIndex } from '@/config/marketing'
import { MODULE_META_LIST } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'

/** Entry animation for LCP candidates. Transform only, so the text paints opaque. */
const ENTER_OPAQUE = 'animate-in slide-in-from-bottom-2 duration-700 ease-out-quint fill-mode-both motion-reduce:animate-none'

/** Fades the top of the landscape into the sky colour of the card. */
const SKY_FADE = 'sm:[mask-image:linear-gradient(to_bottom,transparent,black_14%)]'

function ModuleStrip() {
  const items = (hidden: boolean) =>
    MODULE_META_LIST.map((module) => (
      <TrackedLink
        key={`${module.slug}-${hidden}`}
        href={`/curriculum#module-${module.slug}`}
        event="home_secondary_cta_click"
        args={{ location: 'hero', target: 'curriculum' }}
        prefetch={false}
        aria-hidden={hidden || undefined}
        tabIndex={hidden ? -1 : undefined}
        className="mr-2 inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-[0.875rem] bg-surface/95 py-1 pl-1 pr-4 text-body-sm font-semibold text-foreground transition-colors duration-200 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
      >
        <span className="grid size-9 place-items-center rounded-[0.625rem] bg-surface-muted text-[0.8125rem] font-bold tabular-nums text-ink-muted">
          {padIndex(module.number)}
        </span>
        {module.title}
      </TrackedLink>
    ))

  return (
    <div className="module-strip absolute inset-x-0 bottom-0 z-10 flex items-center gap-2 py-2.5 pr-3 sm:py-4 sm:pr-4">
      <nav aria-label="The nine modules" className="mask-fade-x min-w-0 flex-1">
        <div>
          {items(false)}
          {items(true)}
        </div>
      </nav>
      {/* Touch screens have no hover, so the strip needs its own pause. A checkbox keeps it script-free. */}
      <label className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-[0.875rem] bg-surface/95 text-foreground transition-colors duration-200 hover:bg-surface has-focus-visible:ring-2 has-focus-visible:ring-focus">
        <input type="checkbox" aria-label="Pause the moving module list" className="peer absolute inset-0 cursor-pointer opacity-0" />
        <Pause size={16} aria-hidden="true" className="peer-checked:hidden" />
        <Play size={16} aria-hidden="true" className="hidden peer-checked:block" />
      </label>
    </div>
  )
}

export function HeroSection() {
  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      data-home-section="hero"
      className="relative m-2 overflow-hidden rounded-[1.375rem] bg-surface-muted sm:m-3 sm:rounded-[1.75rem]"
    >
      <div className="relative z-10 px-5 pt-24 text-center sm:pt-32">
        <h1 id="hero-heading" className={cn(ENTER_OPAQUE, DISPLAY_TITLE)}>
          Learn product management.{' '}
          <span className="block text-foreground/60">Leave with a portfolio you can share.</span>
        </h1>
        <p className={cn(ENTER_OPAQUE, 'mt-5 text-[1.0625rem] font-medium leading-normal text-balance text-foreground/80 delay-100 sm:text-[1.1875rem]')}>
          90 lessons, 9 capstones. Free, permanently.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <HeroCtaLink />
          <TrackedLink
            href="/lessons/lesson-001"
            event="home_secondary_cta_click"
            args={{ location: 'hero', target: 'sample_lesson' }}
            className={BUTTON_SECONDARY}
          >
            Read the first lesson
            <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
          </TrackedLink>
        </div>
      </div>

      {/* Height follows the width, so all nine stands stay in view on wide screens. */}
      <div className={cn('relative mt-5 h-80 sm:-mt-2 sm:h-[max(30rem,46vw)]', SKY_FADE)}>
        <Landscape name="hero" preload className="object-[46%_30%] sm:object-[50%_4%]" />
      </div>

      <ModuleStrip />
    </section>
  )
}
