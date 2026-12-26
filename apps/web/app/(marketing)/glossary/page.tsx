import type { Metadata } from 'next'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { getGlossaryDefinedTermSetSchema } from '@/lib/schema'
import {
  fetchGlossaryData,
  groupGlossaryByLetter,
  ALPHABET,
  glossaryTermPath,
  withFullStop,
} from '@/lib/glossary'
import { OpenHashModule } from '@/components/marketing/site/open-hash-module'
import { GlossarySearch } from '@/components/marketing/glossary-search'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import {
  BUTTON_GLASS,
  BUTTON_WHITE,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SECTION_END,
} from '@/components/marketing/styles'
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: { absolute: 'Product Management Glossary: 470+ Terms & Mental Models | Prodily' },
  description:
    'A to Z of 470+ product management terms, metrics and failure patterns, each explained in a sentence or two and linked to the lesson that teaches it.',
  alternates: {
    canonical: `${siteUrl}/glossary`,
  },
  openGraph: {
    title: { absolute: 'Product Management Glossary: 470+ Terms & Mental Models | Prodily' },
    description:
      'A to Z of 470+ product management terms, metrics and failure patterns, each explained in a sentence or two and linked to the lesson that teaches it.',
    url: `${siteUrl}/glossary`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily Product Management Glossary',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: { absolute: 'Product Management Glossary: 470+ Terms & Mental Models | Prodily' },
    description:
      'A to Z of 470+ product management terms, metrics and failure patterns, each explained in a sentence or two and linked to the lesson that teaches it.',
    images: [BRAND.assets.ogImage],
  },
}

/** Clears the pinned A to Z bar. */
const UNDER_BAR = 'scroll-mt-[calc(var(--launch-banner-h,0px)+5rem)]'

/**
 * Styles for every term row, set once on the list. Repeated on 479 rows (and again in the
 * page data Next sends), the same classes were most of a 1.8 MB page.
 */
const ROWS = cn(
  HAIRLINE_ROWS,
  '[&_article]:grid [&_article]:scroll-mt-[calc(var(--launch-banner-h,0px)+5rem)] [&_article]:gap-x-8 [&_article]:gap-y-1.5 [&_article]:py-[1.375rem] md:[&_article]:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_5rem] md:[&_article]:items-baseline',
  '[&_article[hidden]]:hidden',
  '[&_h3]:font-display [&_h3]:text-[1.1875rem] [&_h3]:font-semibold [&_h3]:leading-snug [&_h3]:tracking-[-0.022em] [&_h3]:text-foreground',
  '[&_h3>a]:relative [&_h3>a]:after:absolute [&_h3>a]:after:inset-x-0 [&_h3>a]:after:-inset-y-2.5',
  '[&_h3>span]:block [&_h3>span]:font-sans [&_h3>span]:text-[0.875rem] [&_h3>span]:font-normal [&_h3>span]:tracking-normal [&_h3>span]:text-ink-muted',
  '[&_p]:text-[1rem] [&_p]:text-ink-muted [&_p]:text-pretty',
  '[&_a]:rounded-sm [&_a]:hover:text-primary [&_a]:focus-visible:outline-none [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-focus',
  '[&_article>a]:inline-flex [&_article>a]:min-h-11 [&_article>a]:items-center [&_article>a]:justify-self-start [&_article>a]:whitespace-nowrap [&_article>a]:text-[0.9375rem] [&_article>a]:font-semibold [&_article>a]:text-primary [&_article>a]:hover:text-foreground md:[&_article>a]:justify-self-end',
)

export default async function GlossaryPage() {
  const terms = await fetchGlossaryData()
  const grouped = groupGlossaryByLetter(terms)

  const jsonLd = getGlossaryDefinedTermSetSchema(
    terms.map((t) => ({
      term: t.term,
      slug: t.slug,
    }))
  )

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <PageHead
        title="Product management glossary"
        lead={`${terms.length} terms, metrics and failure patterns taught across the ${COURSE_TOTALS.lessons} lessons, each linked to the lesson that introduces it.`}
      >
        <GlossarySearch total={terms.length} />
        <p className="mt-2 text-[0.9375rem] text-ink-muted">
          For ways to make a decision, see the{' '}
          <Link href="/frameworks" className={LINK_TEXT}>
            frameworks
          </Link>
          .
        </p>
      </PageHead>

      <div className={cn(CONTAINER, SECTION_END, 'pt-10')}>
        {/* Letters start closed (all but A), so the page is a short list and every term
            is still in the HTML. OpenHashModule opens the letter a link points to. */}
        <OpenHashModule />
        <nav
          aria-label="Alphabetical index"
          className="sticky top-[var(--launch-banner-h,0px)] z-20 -mx-5 overflow-x-auto border-b border-border bg-background px-5 py-2 md:-mx-10 md:px-10"
        >
          <ul className="flex w-max min-w-full justify-between gap-0.5">
            {ALPHABET.map((letter) => {
              const count = grouped[letter]?.length ?? 0
              return (
                <li key={letter}>
                  {count > 0 ? (
                    <a
                      href={`#letter-${letter}`}
                      title={`${letter}: ${count} terms`}
                      className="flex size-11 items-center justify-center rounded-[0.6875rem] font-semibold text-ink-body hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {letter}
                    </a>
                  ) : (
                    <span aria-hidden="true" className="flex size-11 select-none items-center justify-center font-semibold text-ink-muted/40">
                      {letter}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>

        {ALPHABET.map((letter) => {
          const letterTerms = grouped[letter] ?? []
          if (letterTerms.length === 0) return null

          return (
            <section key={letter} id={`letter-${letter}`} data-letter aria-labelledby={`heading-letter-${letter}`} className={cn(UNDER_BAR, 'border-b border-border')}>
              <details open={letter === 'A'} className="group/letter">
                <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center gap-4 rounded-xl hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
                  <h2 id={`heading-letter-${letter}`} className="font-display text-[2rem] font-bold leading-none tracking-[-0.035em]">
                    {letter}
                  </h2>
                  <span className="ml-auto text-ink-muted">
                    {letterTerms.length} {letterTerms.length === 1 ? 'term' : 'terms'}
                  </span>
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-ink-muted transition-transform duration-200 ease-out-quint group-open/letter:rotate-180 motion-reduce:transition-none" />
                </summary>

                <div className={ROWS}>
                  {letterTerms.map((item) => (
                    <article
                      key={item.slug}
                      id={item.slug}
                      data-term
                    >
                      <h3>
                        <Link href={glossaryTermPath(item.slug)}>{item.name}</Link>
                        {item.badge && <span>{item.badge}</span>}
                      </h3>
                      <p>{withFullStop(item.definition)}</p>
                      <Link href={`/lessons/${item.lessonSlug}`} prefetch={false}>
                        {`Lesson ${item.firstTaughtLesson}`}
                      </Link>
                    </article>
                  ))}
                </div>
              </details>
            </section>
          )
        })}
      </div>

      <CtaCard title="See the terms in use" text="Each term links to the lesson that teaches it. Lesson 1 is open without an account.">
        <Link href="/lessons/lesson-001" className={BUTTON_WHITE}>
          Read lesson 1
        </Link>
        <Link href="/curriculum" className={BUTTON_GLASS}>
          See all {COURSE_TOTALS.lessons} lessons
        </Link>
      </CtaCard>
    </div>
  )
}
