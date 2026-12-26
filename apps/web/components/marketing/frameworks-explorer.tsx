'use client'

import { useState } from 'react'
import Link from 'next/link'

import { PageHead } from '@/components/marketing/site/page-parts'
import { SearchField } from '@/components/marketing/site/search-field'
import { Button } from '@/components/ui/button'
import {
  BUTTON_PRIMARY,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SECTION_END,
  SHEET,
  SPLIT_TITLE,
} from '@/components/marketing/styles'
import type { FrameworkDetail } from '@/config/frameworks'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { useRevealOnScroll } from '@/hooks/use-reveal-on-scroll'
import type { FrameworkItem } from '@/lib/frameworks'
import { cn } from '@/lib/utils'

interface FrameworksExplorerProps {
  /** The teaching models from the lessons. */
  frameworks: FrameworkItem[]
  /** The established frameworks that have their own page. */
  details?: FrameworkDetail[]
  /** Drawn here so the search field can sit in it. */
  header: { title: string; lead: string }
}

export function FrameworksExplorer({ frameworks, details = [], header }: FrameworksExplorerProps) {
  const prefersReducedMotion = useReducedMotion()
  // Rows are visible in the server HTML (the SEO audit flagged the old opacity: 0
  // start). Only rows still off screen after hydration are hidden, then revealed.
  const revealRef = useRevealOnScroll(prefersReducedMotion)
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState(details[0]?.slug)

  const needle = query.trim().toLowerCase()
  const matches = (text: string) => text.toLowerCase().includes(needle)
  const tabs = details.filter((fw) => matches(`${fw.title} ${fw.summary}`))
  const list = frameworks.filter((fw) => matches(`${fw.name} ${fw.summary} ${fw.definition}`))
  const selected = tabs.find((fw) => fw.slug === picked)?.slug ?? tabs[0]?.slug
  const found = tabs.length + list.length

  return (
    <>
      <PageHead title={header.title} lead={header.lead}>
        <SearchField label="Search frameworks" value={query} onChange={setQuery} />
        <p role="status" className="mt-3 text-[0.9375rem] text-ink-muted empty:mt-0">
          {needle ? (found === 0 ? `No frameworks match "${query.trim()}".` : `${found} ${found === 1 ? 'framework' : 'frameworks'} found.`) : ''}
        </p>
      </PageHead>

      {details.length > 0 && (
        <div
          hidden={tabs.length === 0}
          className={cn(CONTAINER, 'relative -mt-5 grid gap-4 md:-mt-9 lg:grid-cols-[21.25rem_minmax(0,1fr)] lg:items-start lg:gap-10')}
        >
          <div role="group" aria-label="Choose a framework" className="flex min-w-0 gap-1.5 overflow-x-auto p-1 pt-8 md:pt-14 lg:grid lg:gap-0.5 lg:pt-[4.5rem]">
            {tabs.map((fw) => (
              <Button
                key={fw.slug}
                type="button"
                variant="ghost"
                aria-pressed={fw.slug === selected}
                onClick={() => setPicked(fw.slug)}
                className="h-auto min-h-12 shrink-0 justify-start rounded-xl px-4 py-2 text-left text-[1rem] font-normal text-ink-body max-lg:bg-surface-muted lg:whitespace-normal aria-pressed:bg-surface-muted aria-pressed:font-semibold aria-pressed:text-foreground max-lg:aria-pressed:bg-foreground max-lg:aria-pressed:text-background"
              >
                {fw.title}
              </Button>
            ))}
          </div>

          {/* Every panel is in the HTML, so each framework page stays linked. */}
          {details.map((fw) => (
            <article key={fw.slug} hidden={fw.slug !== selected} className={cn(SHEET, 'min-w-0 px-6 py-7 md:min-h-[35rem] md:px-14 md:py-14 lg:col-start-2 lg:row-start-1')}>
              <p className="text-[0.875rem] text-ink-muted">
                {fw.citation.author}
                {fw.citation.year ? `, ${fw.citation.year}` : ''}
              </p>
              <h2 className={cn(SPLIT_TITLE, 'mb-4 mt-2')}>{fw.title}</h2>
              <p className="text-[1.1875rem] leading-normal text-foreground">{fw.whenToUse}</p>
              <dl className={cn(HAIRLINE_ROWS, 'my-8')}>
                <div className="grid gap-1 py-4 md:grid-cols-[7.5rem_minmax(0,1fr)] md:gap-4">
                  <dt className="font-semibold text-primary">Example</dt>
                  <dd className="text-ink-body">{fw.workedExample.scenario}</dd>
                </div>
                <div className="grid gap-1 py-4 md:grid-cols-[7.5rem_minmax(0,1fr)] md:gap-4">
                  <dt className="font-semibold text-primary">Outcome</dt>
                  <dd className="text-ink-body">{fw.workedExample.outcome}</dd>
                </div>
                <div className="grid gap-1 py-4 md:grid-cols-[7.5rem_minmax(0,1fr)] md:gap-4">
                  <dt className="font-semibold text-primary">Related lessons</dt>
                  <dd>
                    {fw.relatedLessons.map((lesson) => (
                      <Link key={lesson.slug} href={`/lessons/${lesson.slug}`} prefetch={false} className={cn(LINK_TEXT, 'block py-1 no-underline')}>
                        Lesson {lesson.lessonNumber}, {lesson.title}
                      </Link>
                    ))}
                  </dd>
                </div>
              </dl>
              <Link href={`/frameworks/${fw.slug}`} className={BUTTON_PRIMARY}>
                See the worked example
                <span className="sr-only">: {fw.title}</span>
              </Link>
            </article>
          ))}
        </div>
      )}

      <section
        aria-labelledby="frameworks-list-heading"
        className={cn(CONTAINER, SECTION_END, 'grid gap-6 pt-20 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-[clamp(2rem,6vw,5.5rem)] md:pt-[clamp(5rem,8vw,7.5rem)]')}
      >
        <div>
          <h2 id="frameworks-list-heading" className={SPLIT_TITLE}>
            Models from the lessons
          </h2>
          <p className="mt-3.5 text-ink-muted">
            {frameworks.length} teaching models used across the curriculum. Some are Prodily&apos;s own, many build on established work.
          </p>
          <p className="mt-4 text-[0.9375rem] text-ink-muted">
            Looking for quick definitions of individual terms?{' '}
            <Link href="/glossary" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
              Browse the A to Z glossary
            </Link>
          </p>
        </div>
        <ul className={cn(HAIRLINE_ROWS, 'min-w-0 self-start')}>
          {frameworks.map((fw) => (
            <li key={fw.slug} hidden={!list.includes(fw)}>
              <article id={fw.slug} ref={revealRef} className="scroll-mt-24">
                <Link
                  href={`/lessons/${fw.lessonSlug}`}
                  prefetch={false}
                  className="group grid gap-1 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_5rem] lg:items-baseline lg:gap-7"
                >
                  <h3 className="font-display text-[1.125rem] font-semibold leading-snug text-foreground group-hover:text-primary">
                    <dfn className="not-italic">{fw.name}</dfn>
                  </h3>
                  <span className="text-[0.96875rem] text-ink-muted">{fw.summary}</span>
                  <span className="whitespace-nowrap text-ink-muted lg:text-right">Lesson {fw.lessonNumber}</span>
                </Link>
              </article>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
