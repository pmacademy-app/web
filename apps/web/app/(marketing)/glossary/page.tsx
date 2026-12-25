import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { getGlossaryDefinedTermSetSchema } from '@/lib/schema'
import {
  fetchGlossaryData,
  groupGlossaryByLetter,
  ALPHABET,
  glossaryTermPath,
} from '@/lib/glossary'
import { GlossarySearch } from '@/components/marketing/glossary-search'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import {
  BUTTON_GLASS,
  BUTTON_WHITE,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SCROLL_OFFSET,
  SECTION_END,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: { absolute: 'Product Management Glossary: 470+ Terms & Mental Models | Prodily' },
  description:
    'Comprehensive A to Z product management glossary defining 470+ product concepts, frameworks, discovery techniques, metrics, and failure patterns taught in Prodily.',
  alternates: {
    canonical: `${siteUrl}/glossary`,
  },
  openGraph: {
    title: { absolute: 'Product Management Glossary: 470+ Terms & Mental Models | Prodily' },
    description:
      'Comprehensive A to Z product management glossary defining 470+ product concepts, frameworks, discovery techniques, metrics, and failure patterns.',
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
      'Explore 470+ product management terms, mental models, and failure patterns taught in the Prodily curriculum.',
    images: [BRAND.assets.ogImage],
  },
}

export default async function GlossaryPage() {
  const terms = await fetchGlossaryData()
  const grouped = groupGlossaryByLetter(terms)

  const jsonLd = getGlossaryDefinedTermSetSchema(
    terms.map((t) => ({
      term: t.term,
      definition: t.definition,
      slug: t.slug,
      lessonNumber: t.firstTaughtLesson,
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
          Looking for structured decision models? Explore our{' '}
          <Link href="/frameworks" className={LINK_TEXT}>
            Frameworks &amp; Mental Models
          </Link>{' '}
          collection.
        </p>
      </PageHead>

      <div className={cn(CONTAINER, SECTION_END, 'pt-10')}>
        <nav aria-label="Alphabetical index" className="border-b border-border pb-5">
          <ul className="flex flex-wrap justify-between gap-0.5 max-md:justify-start">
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
            <section key={letter} id={`letter-${letter}`} data-letter aria-labelledby={`heading-letter-${letter}`} className={SCROLL_OFFSET}>
              <div className="flex items-baseline justify-between gap-4 pb-5 pt-9 md:pt-14">
                <h2 id={`heading-letter-${letter}`} className={SECTION_TITLE}>
                  {letter}
                </h2>
                <span className="text-ink-muted">
                  {letterTerms.length} {letterTerms.length === 1 ? 'term' : 'terms'}
                </span>
              </div>

              <div className={HAIRLINE_ROWS}>
                {letterTerms.map((item) => (
                  <article
                    key={item.slug}
                    id={item.slug}
                    data-term
                    className={cn(SCROLL_OFFSET, 'grid gap-x-8 gap-y-1.5 py-[1.375rem] md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_5rem] md:items-baseline')}
                  >
                    <h3 className="font-display text-[1.1875rem] font-semibold leading-snug tracking-[-0.022em] text-foreground">
                      <Link
                        href={glossaryTermPath(item.slug)}
                        className="relative rounded-sm after:absolute after:inset-x-0 after:-inset-y-2.5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        {item.name}
                      </Link>
                      {item.badge && <span className="block font-sans text-[0.875rem] font-normal tracking-normal text-ink-muted">{item.badge}</span>}
                    </h3>
                    <p className="text-[1rem] text-ink-muted text-pretty">{item.definition}</p>
                    <Link
                      href={`/lessons/${item.lessonSlug}`}
                      prefetch={false}
                      className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center justify-self-start whitespace-nowrap text-[0.9375rem] no-underline md:justify-self-end')}
                    >
                      Lesson {item.firstTaughtLesson}
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          )
        })}
      </div>

      <CtaCard title="Put vocabulary into structured practice" text="Every glossary term connects directly to our hands-on curriculum with interactive quizzes, mental models, and real-world product assignments.">
        <Link href="/curriculum" className={BUTTON_WHITE}>
          Explore the {COURSE_TOTALS.lessons} lessons
        </Link>
        <Link href="/frameworks" className={BUTTON_GLASS}>
          Explore frameworks
        </Link>
      </CtaCard>
    </div>
  )
}
