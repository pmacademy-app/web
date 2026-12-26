/**
 * Split layout shared by the sign-in pages (server component, no client code).
 *
 * White form column on the left, the cloud sky with one white sheet on the right. On
 * phones the sky moves under the form. The sky is one screen tall and stays put while a long
 * form scrolls, so its sheet is always in view. Pages put their own `h1` in `children`.
 */

import type { ReactNode } from 'react'

import { BrandLogo } from '@/components/brand/BrandLogo'
import { SHEET } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'
import { LEVEL_THRESHOLDS } from '@/lib/xp/xp'

/** H1 and the line under it on the sign-in pages. */
export const AUTH_TITLE =
  'font-display text-[clamp(2.125rem,3.2vw,2.875rem)] font-bold leading-[1.06] tracking-[-0.035em] text-foreground text-balance'
export const AUTH_LEAD = 'mt-3 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty'

/** Each title once: the last three levels share Chief Product Officer. */
const LADDER = LEVEL_THRESHOLDS.filter((step, i, all) => step.title !== all[i - 1]?.title)

interface AuthShellProps {
  /** What the sheet on the sky shows. */
  card?: 'lesson' | 'ladder'
  children: ReactNode
}

export function AuthShell({ card = 'lesson', children }: AuthShellProps) {
  return (
    <div className="mx-auto grid min-h-[100dvh] max-w-[107.5rem] bg-background max-md:grid-rows-[auto_auto] md:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 pb-8 pt-3 md:px-10 md:pb-10 md:pt-5 lg:pl-20">
        <a
          href={BRAND.siteUrl}
          aria-label={`Go to ${BRAND.fullName} homepage`}
          className="inline-flex min-h-11 w-fit items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        >
          <BrandLogo variant="mark-prodily" size="sm" priority />
        </a>
        <div className="m-auto w-full max-w-[27.5rem] pt-7 md:pt-6">{children}</div>
      </div>

      <aside className="flex p-3 md:sticky md:top-0 md:h-[100dvh] md:self-start md:p-4">
        <div className="bg-sky-tall flex min-h-[18.75rem] w-full items-end rounded-[1.625rem] p-5 md:p-10">
          <div className={cn(SHEET, 'w-full max-w-[22.5rem] p-7')}>
            {card === 'ladder' ? (
              <>
                <p className="text-[0.875rem] text-ink-muted">The career ladder you climb as you learn</p>
                <ol className="mt-4">
                  {LADDER.map(({ level, title }) => (
                    <li key={level} className="flex gap-3.5 border-t border-border py-2 text-[0.9375rem]">
                      <span className="font-semibold text-primary" aria-hidden="true">{level}</span>
                      {title}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                {/* Lesson 1 as published: title and reading time from content/dist. */}
                <p className="text-[0.875rem] text-ink-muted">Your first lesson</p>
                <p className="mt-2 mb-3.5 font-display text-[1.6875rem] font-semibold leading-[1.15] tracking-[-0.022em]">
                  What is Product Management?
                </p>
                <p className="text-[0.875rem] text-ink-muted">25 min read</p>
                <ul className="mt-5 text-[0.9375rem]">
                  <li className="border-t border-border py-2.5">Then {COURSE_TOTALS.lessons - 1} more lessons</li>
                  <li className="border-t border-border py-2.5">{COURSE_TOTALS.modules} capstones for your portfolio</li>
                  <li className="border-t border-border pt-2.5">A certificate anyone can check</li>
                </ul>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
