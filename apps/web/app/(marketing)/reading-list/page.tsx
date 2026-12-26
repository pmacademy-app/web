import type { Metadata } from 'next'
import { ChevronDown, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { OpenHashModule } from '@/components/marketing/site/open-hash-module'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import {
  BUTTON_GLASS,
  BUTTON_WHITE,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SCROLL_OFFSET,
  SECTION_END,
} from '@/components/marketing/styles'
import { READING_KIND_LABELS, READING_LIST, readingForModule, readingHref } from '@/config/reading-list'
import { BRAND } from '@/lib/brand'
import { COURSE_TOTALS, MODULE_META_LIST } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
const title = 'Product Management Reading List: Books and Articles | Prodily'
const description = `${READING_LIST.length} product management books, articles and guides behind the Prodily lessons, grouped by module, with a note on what each one is good for.`

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${siteUrl}/reading-list` },
  openGraph: {
    title: { absolute: title },
    description,
    url: `${siteUrl}/reading-list`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily product management reading list',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: { absolute: title },
    description,
    images: [BRAND.assets.ogImage],
  },
}

export default function ReadingListPage() {
  return (
    <div>
      <PageHead
        title="Reading list"
        lead={`${READING_LIST.length} books, articles and guides behind the ${COURSE_TOTALS.lessons} lessons, grouped by module. None of it is required to finish the course.`}
      >
        <p className="text-[0.9375rem] text-ink-muted">
          Items marked “Free online” open a free page. Other books open a search on Open Library.
        </p>
      </PageHead>

      <div className={cn(CONTAINER, SECTION_END, 'pt-10')}>
        <OpenHashModule />
        {MODULE_META_LIST.map((module) => {
          const items = readingForModule(module.number)
          return (
            <section
              key={module.slug}
              id={`module-${module.number}`}
              aria-labelledby={`reading-module-${module.number}`}
              className={cn(SCROLL_OFFSET, 'border-b border-border first-of-type:border-t')}
            >
              <details open={module.number === 1} className="group/module">
                <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center gap-4 rounded-xl py-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
                  <h2
                    id={`reading-module-${module.number}`}
                    className="min-w-0 font-display text-[1.375rem] font-bold leading-tight tracking-[-0.022em] text-balance md:text-[1.75rem]"
                  >
                    <span className="block font-sans text-[0.875rem] font-medium tracking-normal text-ink-muted">
                      Module {module.number}
                    </span>
                    {module.title}
                  </h2>
                  <span className="ml-auto shrink-0 text-ink-muted">{items.length} items</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="size-5 shrink-0 text-ink-muted transition-transform duration-200 ease-out-quint group-open/module:rotate-180 motion-reduce:transition-none"
                  />
                </summary>

                <ul className={HAIRLINE_ROWS}>
                  {items.map((item) => (
                    <li
                      key={item.title}
                      className="grid gap-x-8 gap-y-1.5 py-[1.375rem] md:grid-cols-[minmax(0,5fr)_minmax(0,5fr)_minmax(0,2fr)]"
                    >
                      <div>
                        <h3 className="font-display text-[1.1875rem] font-semibold leading-snug tracking-[-0.022em]">
                          <a
                            href={readingHref(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-sm text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                          >
                            {item.title}
                            <ExternalLink aria-hidden="true" className="ml-1.5 inline size-4 align-[-0.125em] text-ink-muted" />
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        </h3>
                        <p className="mt-1 text-[0.9375rem] text-ink-muted">{item.author}</p>
                        <p className="mt-1 text-[0.875rem] text-ink-muted">
                          {READING_KIND_LABELS[item.kind]}
                          {item.url && <span className="font-semibold text-primary"> · Free online</span>}
                        </p>
                      </div>
                      <p className="text-[1rem] text-ink-body text-pretty">{item.note}</p>
                      <p className="text-[0.9375rem] text-ink-muted">
                        {item.lessons.length === 1 ? 'Lesson ' : 'Lessons '}
                        {[...item.lessons].sort((a, b) => a - b).map((n, i) => (
                          <span key={n}>
                            {i > 0 && ', '}
                            <Link
                              href={`/lessons/lesson-${String(n).padStart(3, '0')}`}
                              prefetch={false}
                              aria-label={`Lesson ${n}`}
                              className={cn(LINK_TEXT, 'inline-block px-0.5 py-1')}
                            >
                              {n}
                            </Link>
                          </span>
                        ))}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          )
        })}
      </div>

      <CtaCard
        title="Read it, then use it"
        text="Each lesson turns these ideas into a quiz, flashcards and a short reflection."
      >
        <Link href="/curriculum" className={BUTTON_WHITE}>
          Explore the {COURSE_TOTALS.lessons} lessons
        </Link>
        <Link href="/glossary" className={BUTTON_GLASS}>
          Open the glossary
        </Link>
      </CtaCard>
    </div>
  )
}
