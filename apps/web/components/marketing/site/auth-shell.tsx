/**
 * Split layout shared by the sign-in pages (server component, no client code).
 *
 * Two rounded panels on a muted page. On wide screens the left one is the clay path
 * under a deep green wash, with the logo, a heading and up to three cards. On phones it
 * shrinks to a short strip above the form. The right panel holds the form, centred.
 * Pages put their own `h1` in `children`; the line here is a tagline, not a heading.
 */

import type { ReactNode } from 'react'

import { BrandLogo } from '@/components/brand/BrandLogo'
import { Landscape } from '@/components/marketing/site/art'
import { BRAND } from '@/lib/brand'

/** Deep brand green behind white text. */
const DEEP = 'color-mix(in srgb, var(--color-primary) 82%, var(--color-foreground))'

export interface AuthShellCard {
  title: string
  body: string
}

interface AuthShellProps {
  /** Small line above the heading. */
  eyebrow: string
  /** Big white heading on the picture. */
  heading: string
  /** Up to three cards at the bottom of the picture. Wide screens only. */
  cards?: readonly AuthShellCard[]
  children: ReactNode
}

export function AuthShell({ eyebrow, heading, cards = [], children }: AuthShellProps) {
  return (
    <div className="grid min-h-[100dvh] gap-3 bg-surface-muted p-3 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)]">
      <aside
        style={{ backgroundColor: DEEP }}
        className="relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-[2rem] p-6 text-surface sm:p-8 lg:min-h-[calc(100dvh-1.5rem)] lg:rounded-[2.5rem] lg:p-10"
      >
        <div className="absolute inset-0 -z-20">
          <Landscape name="path" decorative preload sizes="(min-width: 1024px) 50vw, 100vw" className="max-lg:h-[68%] object-[50%_38%] lg:object-[50%_30%]" />
        </div>
        {/* Dark behind the logo and the text, clear in between. */}
        <div
          aria-hidden="true"
          style={{
            backgroundImage: `linear-gradient(to top, ${DEEP} 42%, transparent 72%), linear-gradient(to bottom, ${DEEP} 6%, color-mix(in srgb, ${DEEP} 70%, transparent) 26%, transparent 48%)`,
          }}
          className="absolute inset-0 -z-10 lg:hidden"
        />
        <div
          aria-hidden="true"
          style={{
            backgroundImage:
              cards.length > 0
                ? `linear-gradient(to bottom, ${DEEP} 0%, color-mix(in srgb, ${DEEP} 84%, transparent) 22%, transparent 46%, transparent 54%, color-mix(in srgb, ${DEEP} 88%, transparent) 78%, ${DEEP} 100%)`
                : `linear-gradient(to bottom, ${DEEP} 0%, color-mix(in srgb, ${DEEP} 84%, transparent) 22%, transparent 46%)`,
          }}
          className="absolute inset-0 -z-10 max-lg:hidden"
        />

        <div className="space-y-24 lg:space-y-4">
          <a
            href={BRAND.siteUrl}
            aria-label={`Go to ${BRAND.fullName} homepage`}
            className="inline-flex w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
          >
            <BrandLogo variant="mark-prodily" size="md" onDark />
          </a>
          <div className="space-y-2">
            <p className="text-[0.9375rem] font-semibold text-surface">{eyebrow}</p>
            <p className="max-w-[17ch] font-display text-[clamp(1.875rem,3.6vw,3.25rem)] font-extrabold leading-[1.03] tracking-[-0.04em] text-surface text-balance">
              {heading}
            </p>
          </div>
        </div>

        {cards.length > 0 ? (
          <ul className="grid gap-2 max-lg:hidden">
            {cards.map((card) => (
              <li key={card.title} className="rounded-[1.25rem] bg-surface/95 px-5 py-4">
                <p className="font-display text-[1rem] font-bold leading-snug tracking-[-0.01em] text-foreground">{card.title}</p>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-muted">{card.body}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </aside>

      <div className="flex rounded-[2rem] bg-background lg:rounded-[2.5rem]">
        <div className="m-auto w-full max-w-[27.5rem] px-5 py-10 sm:px-0 sm:py-14">{children}</div>
      </div>
    </div>
  )
}
