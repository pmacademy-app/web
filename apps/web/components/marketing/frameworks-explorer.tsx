'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { PageHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BOX_WRAP,
  CARD,
  CARD_INTERACTIVE,
  CARD_TITLE,
  FIELD,
  LINK_QUIET,
  SECTION_GAP,
  SECTION_LEAD,
  SECTION_TITLE,
  skillAccent,
} from '@/components/marketing/styles'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { useRevealOnScroll } from '@/hooks/use-reveal-on-scroll'
import { MODULE_META, MODULE_SLUGS } from '@/lib/curriculum/module-meta'
import type { FrameworkItem } from '@/lib/frameworks'
import { cn } from '@/lib/utils'

interface FrameworksExplorerProps {
  frameworks: FrameworkItem[]
  /** When given, the explorer draws the page header too, so the search field can sit in it. */
  header?: { title: string; eyebrow: string; lead: string }
}

/** Skill colour of a module: its first competency cluster. */
function moduleSkill(moduleNumber: number): string {
  const slug = MODULE_SLUGS[moduleNumber - 1]
  return slug ? MODULE_META[slug].skills[0] : 'strategy'
}

/** The featured framework's drawing: three corners, one decision. Tokens only. */
function TriangleDrawing() {
  return (
    <svg viewBox="0 0 360 300" role="img" aria-label="A triangle with Desirability at the top, Feasibility bottom left and Viability bottom right" className="h-auto w-full max-w-[26rem]">
      <polygon points="180,52 62,248 298,248" className="fill-surface stroke-primary" strokeWidth="2.5" strokeLinejoin="round" />
      <text x="180" y="186" textAnchor="middle" className="fill-ink-muted text-[13px]">
        A sound decision
      </text>
      <text x="180" y="206" textAnchor="middle" className="fill-ink-muted text-[13px]">
        holds all three
      </text>
      <circle cx="180" cy="52" r="11" className="fill-skill-leadership" />
      <circle cx="62" cy="248" r="11" className="fill-skill-discovery" />
      <circle cx="298" cy="248" r="11" className="fill-skill-strategy" />
      <text x="180" y="26" textAnchor="middle" className="fill-foreground text-[15px] font-semibold">
        Desirability
      </text>
      <text x="62" y="283" textAnchor="middle" className="fill-foreground text-[15px] font-semibold">
        Feasibility
      </text>
      <text x="298" y="283" textAnchor="middle" className="fill-foreground text-[15px] font-semibold">
        Viability
      </text>
    </svg>
  )
}

export function FrameworksExplorer({ frameworks, header }: FrameworksExplorerProps) {
  const prefersReducedMotion = useReducedMotion()
  // Cards are visible in the server HTML (the SEO audit flagged the old opacity: 0
  // start). Only cards still off screen after hydration are hidden, then revealed.
  const revealRef = useRevealOnScroll(prefersReducedMotion)
  const [query, setQuery] = useState('')

  const needle = query.trim().toLowerCase()
  const searching = needle.length > 0
  const featured = searching ? undefined : (frameworks.find((fw) => fw.slug === 'accountability-triangle') ?? frameworks[0])
  const list = frameworks.filter((fw) => {
    if (fw === featured) return false
    if (!searching) return true
    return `${fw.name} ${fw.summary} ${fw.definition}`.toLowerCase().includes(needle)
  })

  return (
    <>
      {header ? (
        <PageHeader eyebrow={header.eyebrow} title={header.title} lead={header.lead} model="model-nodes" skill="discovery">
          <div className="relative max-w-[28rem]">
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search frameworks"
              placeholder="Search frameworks"
              className={cn(FIELD, 'border-border pl-11 pr-11')}
            />
            {searching ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 size-11 -translate-y-1/2 rounded-full text-ink-muted"
              >
                <X size={16} aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </PageHeader>
      ) : null}

      {featured ? (
        <section aria-label="Featured framework" className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
          <article
            id={featured.slug}
            ref={revealRef}
            style={skillAccent(moduleSkill(featured.moduleNumber))}
            className="grid gap-2 rounded-[1.75rem] border border-border bg-surface-muted p-2 sm:gap-3 sm:rounded-[2.5rem] sm:p-3 lg:grid-cols-2"
          >
            <div className="flex flex-col items-start gap-6 p-5 sm:p-9 lg:p-12">
              <div className="flex items-center gap-3.5">
                <Model name={moduleModel(featured.moduleNumber)} size={56} />
                <p className="text-[0.9375rem] font-semibold text-ink-muted">
                  Module {featured.moduleNumber}, Lesson {featured.lessonNumber}. Start here
                </p>
              </div>
              <h2 className={cn(SECTION_TITLE, 'max-w-[14ch]')}>
                <dfn className="not-italic">{featured.name}</dfn>
              </h2>
              <p className="max-w-[48ch] text-[1.125rem] leading-relaxed text-foreground/85 text-pretty">{featured.definition}</p>
              <p className="max-w-[48ch] text-[1rem] leading-relaxed text-ink-muted text-pretty">{featured.keyTakeaway}</p>
              <Link
                href={`/lessons/${featured.lessonSlug}`}
                className="group inline-flex min-h-[3.125rem] items-center gap-2 rounded-[0.875rem] bg-foreground px-5 text-[1rem] font-bold text-background transition-colors duration-200 hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-muted"
              >
                Open the lesson
                <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
              </Link>
            </div>
            <div className="flex min-h-[18rem] items-center justify-center rounded-[1.375rem] bg-tint p-6 sm:rounded-[2rem] sm:p-10">
              {featured.slug === 'accountability-triangle' ? (
                <TriangleDrawing />
              ) : (
                <Model name={moduleModel(featured.moduleNumber)} size={176} />
              )}
            </div>
          </article>
        </section>
      ) : null}

      {list.length > 0 || searching ? (
        <section aria-labelledby="frameworks-list-heading" className={cn(SECTION_GAP, 'mx-auto w-full max-w-[1200px] px-5 lg:px-6')}>
          <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-4">
            <h2 id="frameworks-list-heading" className={cn(SECTION_TITLE, 'max-w-[16ch]')}>
              Tools to reason with, not tips to memorize
            </h2>
            <p className={cn(SECTION_LEAD, 'max-w-[36ch] text-[0.9375rem] sm:text-[1rem]')}>
              Some are Prodily&apos;s own teaching models. Many build on well-known industry frameworks, credited below.
            </p>
          </div>

          {searching ? (
            <p role="status" className="mt-6 text-[1rem] text-ink-muted">
              {list.length === 0 ? `No frameworks match "${query.trim()}".` : `${list.length} ${list.length === 1 ? 'framework' : 'frameworks'} found.`}
            </p>
          ) : null}

          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((fw) => (
              <li key={fw.slug} className="min-w-0">
                <article
                  id={fw.slug}
                  ref={revealRef}
                  style={skillAccent(moduleSkill(fw.moduleNumber))}
                  className={cn(CARD, CARD_INTERACTIVE, 'flex h-full flex-col gap-5 p-5 sm:p-6')}
                >
                  <div className="flex items-center gap-3.5">
                    <Model name={moduleModel(fw.moduleNumber)} size={52} />
                    <p className="text-[0.8125rem] font-semibold leading-snug text-ink-muted">
                      Module {fw.moduleNumber}
                      <br />
                      Lesson {fw.lessonNumber}
                    </p>
                  </div>
                  <h3 className={CARD_TITLE}>
                    <dfn className="not-italic">{fw.name}</dfn>
                  </h3>
                  <p className="text-[0.9375rem] leading-relaxed text-ink-muted text-pretty">{fw.summary}</p>
                  <Link href={`/lessons/${fw.lessonSlug}`} className={cn(LINK_QUIET, 'mt-auto self-start')}>
                    Open the lesson
                    <ArrowRight size={15} aria-hidden="true" className={ARROW_NUDGE} />
                  </Link>
                </article>
              </li>
            ))}

            {searching ? null : (
              <li
                style={skillAccent('leadership')}
                className="flex min-h-[15rem] min-w-0 flex-col justify-between gap-8 rounded-[1.25rem] bg-tint p-5 sm:p-6"
              >
                <h3 className={cn(CARD_TITLE, 'max-w-[16ch] text-[1.375rem]')}>Looking for quick definitions of individual terms?</h3>
                <Link href="/glossary" className={cn(LINK_QUIET, 'self-start')}>
                  Browse the A to Z glossary
                  <ArrowRight size={15} aria-hidden="true" className={ARROW_NUDGE} />
                </Link>
              </li>
            )}
          </ul>
        </section>
      ) : null}
    </>
  )
}
