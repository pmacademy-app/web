/**
 * Building blocks shared by every website page except the homepage (server components).
 *
 * - LandscapeHeader: full-width clay landscape with white text. Curriculum and About.
 * - PageHeader: tinted panel with rounded lower corners and one small clay model.
 * - CtaCard: the dark green card that closes a page.
 *
 * All three run under the fixed navbar, so their top padding already leaves room for it.
 */

import type { ReactNode } from 'react'

import { Landscape, Model, type LandscapeName, type ModelName } from '@/components/marketing/site/art'
import { EYEBROW, PAGE_TITLE, SECTION_GAP, SECTION_TITLE, SHADOW_PAPER, skillAccent } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

/** Skill colour used for tints and eyebrows: strategy, discovery, design, growth... */
type Skill = 'strategy' | 'discovery' | 'design' | 'execution' | 'growth' | 'leadership' | 'technical'

/** Deep brand green behind white text. */
const DEEP = 'bg-[color-mix(in_srgb,var(--color-primary)_82%,var(--color-foreground))]'

/** Eyebrow with a short bar in the skill colour. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn(EYEBROW, 'text-tint flex items-center gap-2.5', className)}>
      <span aria-hidden="true" className="h-1.5 w-5 shrink-0 rounded-full bg-[var(--skill,var(--color-primary))]" />
      {children}
    </p>
  )
}

interface PageHeaderProps {
  title: ReactNode
  /** id for the h1, when a section is labelled by it. */
  titleId?: string
  eyebrow?: ReactNode
  lead?: ReactNode
  /** Small clay model at the right edge. */
  model?: ModelName
  skill?: Skill
  /** Breadcrumb or back link above the eyebrow. */
  above?: ReactNode
  /** Search field, buttons or meta line under the lead. */
  children?: ReactNode
  className?: string
}

export function PageHeader({ title, titleId, eyebrow, lead, model, skill, above, children, className }: PageHeaderProps) {
  return (
    <header
      style={skill ? skillAccent(skill) : undefined}
      className={cn('bg-tint rounded-b-[1.75rem] pb-9 pt-28 sm:rounded-b-[3rem] sm:pb-14 sm:pt-36 lg:pt-40', className)}
    >
      <div className="mx-auto flex max-w-[1200px] items-end justify-between gap-10 px-5 lg:px-6">
        <div className="min-w-0 flex-1">
          {above ? <div className="mb-4">{above}</div> : null}
          {eyebrow ? <Eyebrow className="mb-4">{eyebrow}</Eyebrow> : null}
          <h1 id={titleId} className={cn(PAGE_TITLE, 'max-w-[20ch]')}>
            {title}
          </h1>
          {lead ? <p className="mt-5 max-w-[56ch] text-body-lg leading-relaxed text-foreground/80 text-pretty">{lead}</p> : null}
          {children ? <div className="mt-7">{children}</div> : null}
        </div>
        {model ? <Model name={model} size={128} className={cn('max-lg:hidden', SHADOW_PAPER)} /> : null}
      </div>
    </header>
  )
}

interface LandscapeHeaderProps {
  title: ReactNode
  lead?: ReactNode
  landscape: LandscapeName
  /** object-position utilities for the picture. */
  position?: string
  children?: ReactNode
}

export function LandscapeHeader({ title, lead, landscape, position, children }: LandscapeHeaderProps) {
  return (
    <header className={cn(DEEP, 'relative isolate flex flex-col justify-end overflow-hidden pt-72 sm:min-h-[42rem] sm:pt-80 lg:min-h-[44rem]')}>
      <div className="absolute inset-x-0 top-0 -z-10 h-80 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] sm:h-[74%] lg:h-[88%] sm:[mask-image:linear-gradient(to_bottom,black_38%,transparent)]">
        <Landscape name={landscape} preload className={position} />
      </div>
      {/* Dark green rises from the bottom, so the white text always sits on a solid tone. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 max-sm:hidden bg-[linear-gradient(to_top,color-mix(in_srgb,var(--color-primary)_82%,var(--color-foreground))_34%,transparent_78%)]"
      />
      <div className="mx-auto grid w-full max-w-[1200px] gap-7 px-5 pb-14 sm:pb-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-14 lg:px-6">
        <h1 className={cn(PAGE_TITLE, 'text-surface')}>{title}</h1>
        <div>
          {lead ? <p className="max-w-[46ch] text-body-lg font-medium leading-relaxed text-surface text-pretty">{lead}</p> : null}
          {children ? <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">{children}</div> : null}
        </div>
      </div>
    </header>
  )
}

interface CtaCardProps {
  title: ReactNode
  text?: ReactNode
  /** One or two buttons: BUTTON_SECONDARY first, BUTTON_ACCENT second. */
  children: ReactNode
  headingId?: string
}

export function CtaCard({ title, text, children, headingId = 'page-cta-heading' }: CtaCardProps) {
  return (
    <section aria-labelledby={headingId} className={cn(SECTION_GAP, 'mx-auto max-w-[1424px] px-2 sm:px-3')}>
      <div className={cn(DEEP, 'grid overflow-hidden rounded-[1.75rem] p-2 text-surface sm:rounded-[2.5rem] sm:p-3 lg:grid-cols-2')}>
        <div className="flex flex-col justify-between gap-9 p-5 pt-7 sm:p-9 lg:p-12">
          <div>
            <h2 id={headingId} className={cn(SECTION_TITLE, 'max-w-[16ch] text-surface')}>
              {title}
            </h2>
            {text ? <p className="mt-4 max-w-[44ch] text-body-lg leading-relaxed text-surface/90 text-pretty">{text}</p> : null}
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">{children}</div>
        </div>
        <div className="relative h-56 overflow-hidden rounded-[1.375rem] sm:h-80 sm:rounded-[2rem] lg:h-auto lg:min-h-[24rem]">
          <Landscape name="sunset" sizes="(min-width: 1024px) 700px, 100vw" className="object-[70%_60%]" />
        </div>
      </div>
    </section>
  )
}
