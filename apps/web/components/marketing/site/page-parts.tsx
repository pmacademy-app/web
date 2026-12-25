/**
 * Building blocks of the public website (server components).
 *
 * - SkyFrame: the rounded cloud sky inside its white frame.
 * - PageHead: the opening of a page, sky (centred) or tint (left).
 * - CtaCard: the sky that closes a page, just above the footer.
 * - SplitSection: heading in the left column, content in the right one.
 * - FaqRow: one question that opens.
 *
 * The header (components/layout/navbar.tsx) is absolutely positioned over the top of the
 * page: 32px down on desktop, 16px on phones. SkyFrame `head` and PageHead leave that
 * room, so put one of them first on the page and the bar sits inside its frame.
 */

import type { ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'

import type { LandscapeName, ModelName } from '@/components/marketing/site/art'
import {
  CONTAINER,
  EYEBROW,
  PAGE_TITLE,
  SECTION_GAP,
  SECTION_LEAD,
  SECTION_TITLE,
  SPLIT_TITLE,
  skillAccent,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import type { SkillCluster } from '@/types'

/** Eyebrow with a short bar in the skill colour. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn(EYEBROW, 'text-tint flex items-center gap-2.5', className)}>
      <span aria-hidden="true" className="h-1.5 w-5 shrink-0 rounded-full bg-[var(--skill,var(--color-primary))]" />
      {children}
    </p>
  )
}

/** Top padding that clears the header: frame, bar, then the design's own space. */
const HEAD_SPACE = 'pt-[7.5rem] md:pt-[9.75rem]'

interface SkyFrameProps {
  /** `hero`: home page. `close`: page heads and closing cards. */
  picture?: 'hero' | 'close'
  /** First block of the page: leaves room for the header inside the sky. */
  head?: boolean
  /** Classes of the sky itself (padding, height). */
  className?: string
  /** id of the heading that names the section. */
  labelledBy?: string
  children: ReactNode
}

export function SkyFrame({ picture = 'close', head = false, className, labelledBy, children }: SkyFrameProps) {
  return (
    <div className={cn('px-2 md:px-4', head && 'pt-2 md:pt-4')}>
      <section
        aria-labelledby={labelledBy}
        className={cn(
          'relative overflow-hidden rounded-[1.375rem] text-surface md:rounded-[1.875rem]',
          picture === 'hero' ? 'bg-sky-hero' : 'bg-sky-close',
          head && 'pt-[7rem] md:pt-[8.75rem]',
          className,
        )}
      >
        {children}
      </section>
    </div>
  )
}

interface PageHeadProps {
  tone?: 'sky' | 'tint'
  title: ReactNode
  /** id for the h1, when a section is labelled by it. */
  titleId?: string
  lead?: ReactNode
  eyebrow?: ReactNode
  /** Breadcrumb or back link above the title. */
  above?: ReactNode
  /** Search field, buttons or meta line under the lead. */
  children?: ReactNode
  skill?: SkillCluster
  className?: string
}

export function PageHead({ tone = 'tint', title, titleId, lead, eyebrow, above, children, skill, className }: PageHeadProps) {
  const sky = tone === 'sky'
  const content = (
    <>
      {above ? <div className="mb-6">{above}</div> : null}
      {eyebrow ? <Eyebrow className={cn('mb-4', sky && 'justify-center text-sky-ink')}>{eyebrow}</Eyebrow> : null}
      <h1 id={titleId} className={cn(PAGE_TITLE, 'max-w-[15em]', sky && 'mx-auto max-w-[17em] text-surface')}>
        {title}
      </h1>
      {lead ? <p className={cn(SECTION_LEAD, 'mt-[1.375rem]', sky && 'mx-auto max-w-[31em] text-sky-ink')}>{lead}</p> : null}
      {children ? <div className={cn('mt-8', sky && 'flex flex-wrap justify-center gap-3')}>{children}</div> : null}
    </>
  )

  if (sky) {
    return (
      <header style={skill ? skillAccent(skill) : undefined} className={cn('px-2 pt-2 md:px-4 md:pt-4', className)}>
        <div
          className={cn(
            'bg-sky-close rounded-[1.375rem] px-5 pb-[9.375rem] text-center text-surface md:rounded-[1.875rem] md:px-9 md:pb-[11.5rem]',
            HEAD_SPACE,
          )}
        >
          {content}
        </div>
      </header>
    )
  }

  return (
    <header style={skill ? skillAccent(skill) : undefined} className={cn('px-2 pt-2 md:px-4 md:pt-4', className)}>
      <div className={cn('rounded-[1.375rem] bg-surface-muted px-5 pb-12 md:rounded-[1.875rem] md:px-9 md:pb-[5.25rem]', HEAD_SPACE, 'md:pt-[10.75rem]')}>
        <div className="mx-auto max-w-[1120px]">{content}</div>
      </div>
    </header>
  )
}

interface PageHeaderProps extends Omit<PageHeadProps, 'tone'> {
  /** No longer drawn. Kept while pages move to PageHead. */
  model?: ModelName
}

/** Older name for the tint PageHead. */
export function PageHeader({ model: _model, ...props }: PageHeaderProps) {
  return <PageHead {...props} />
}

interface LandscapeHeaderProps {
  title: ReactNode
  lead?: ReactNode
  /** No longer drawn. Kept while pages move to PageHead. */
  landscape?: LandscapeName
  position?: string
  children?: ReactNode
}

/** Older name for the sky PageHead. */
export function LandscapeHeader({ title, lead, children }: LandscapeHeaderProps) {
  return (
    <PageHead tone="sky" title={title} lead={lead}>
      {children}
    </PageHead>
  )
}

interface CtaCardProps {
  title: ReactNode
  text?: ReactNode
  /** One or two buttons: BUTTON_WHITE (or SECONDARY) first, BUTTON_GLASS second. */
  children: ReactNode
  headingId?: string
}

export function CtaCard({ title, text, children, headingId = 'page-cta-heading' }: CtaCardProps) {
  return (
    <div className={SECTION_GAP}>
      <SkyFrame labelledBy={headingId} className="px-5 pb-[8.75rem] pt-[4.5rem] text-center md:pb-[11.875rem] md:pt-28">
        <h2 id={headingId} className={cn(SECTION_TITLE, 'mx-auto max-w-[18em] text-surface')}>
          {title}
        </h2>
        {text ? <p className={cn(SECTION_LEAD, 'mx-auto mt-[1.375rem] max-w-[31em] text-sky-ink')}>{text}</p> : null}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">{children}</div>
      </SkyFrame>
    </div>
  )
}

interface SplitSectionProps {
  title: ReactNode
  headingId: string
  className?: string
  children: ReactNode
}

/** A section with its h2 on the left. Wrap rows in `HAIRLINE_ROWS` for ruled lists. */
export function SplitSection({ title, headingId, className, children }: SplitSectionProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        CONTAINER,
        SECTION_GAP,
        'grid gap-6 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-[clamp(2rem,6vw,5.5rem)]',
        className,
      )}
    >
      <h2 id={headingId} className={SPLIT_TITLE}>
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

/** One question of a list. Put several inside a `HAIRLINE_ROWS` wrapper. */
export function FaqRow({ question, children, id }: { question: ReactNode; children: ReactNode; id?: string }) {
  return (
    <details id={id} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-5 py-[1.375rem] text-[1.15625rem] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
        {question}
        <Plus size={20} aria-hidden="true" className="shrink-0 text-primary group-open:hidden" />
        <Minus size={20} aria-hidden="true" className="hidden shrink-0 text-primary group-open:block" />
      </summary>
      <div className="pb-[1.625rem] pr-12 text-ink-body text-pretty">{children}</div>
    </details>
  )
}
