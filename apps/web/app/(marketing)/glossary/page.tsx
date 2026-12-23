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
import { ArrowRight } from 'lucide-react'
import { CtaCard, PageHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BOX,
  BOX_WRAP,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CARD_TITLE,
  LINK_QUIET,
  LINK_TEXT,
  SECTION_TITLE,
} from '@/components/marketing/styles'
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

      <PageHeader
        skill="strategy"
        model="model-books"
        eyebrow="Product vocabulary and concepts"
        title="Product Management Glossary"
        lead={`A comprehensive reference of ${terms.length} terms, mental models, discovery habits, metrics, and failure patterns taught across the Prodily 90-lesson curriculum.`}
      >
        <p className="text-[1rem] text-foreground/80">
          Looking for structured decision models? Explore our{' '}
          <Link href="/frameworks" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
            Frameworks &amp; Mental Models
          </Link>{' '}
          collection.
        </p>
      </PageHeader>

      <div className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
        {/* Alphabetical index: sticks under the navbar on wide screens. */}
        <nav
          aria-label="Alphabetical index"
          className="z-20 rounded-[1.375rem] border border-border bg-surface/95 p-1.5 backdrop-blur-md lg:sticky lg:top-[calc(var(--launch-banner-h,0px)+6rem)] lg:rounded-full"
        >
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] justify-items-center gap-0.5 lg:flex lg:justify-between">
            {ALPHABET.map((letter) => {
              const count = grouped[letter]?.length ?? 0
              return (
                <li key={letter}>
                  {count > 0 ? (
                    <a
                      href={`#letter-${letter}`}
                      title={`${letter}: ${count} terms`}
                      className="flex size-11 items-center justify-center rounded-full font-display text-[1rem] font-bold text-foreground transition-colors duration-200 hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {letter}
                    </a>
                  ) : (
                    <span aria-hidden="true" className="flex size-11 select-none items-center justify-center font-display text-[1rem] font-bold text-ink-muted/35">
                      {letter}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="mt-3 space-y-3">
          {ALPHABET.map((letter) => {
            const letterTerms = grouped[letter] ?? []
            if (letterTerms.length === 0) return null

            return (
              <section key={letter} id={`letter-${letter}`} aria-labelledby={`heading-letter-${letter}`} className={cn(BOX, 'scroll-mt-40')}>
                <div className="flex items-baseline justify-between gap-4 px-6 py-5 sm:px-8 lg:px-12">
                  <h2 id={`heading-letter-${letter}`} className={cn(SECTION_TITLE, 'text-tint')}>
                    {letter}
                  </h2>
                  <span className="text-[0.9375rem] font-semibold text-ink-muted">
                    {letterTerms.length} {letterTerms.length === 1 ? 'term' : 'terms'}
                  </span>
                </div>

                <div className="divide-y divide-border border-t border-border">
                  {letterTerms.map((item) => (
                    <article
                      key={item.slug}
                      id={item.slug}
                      className="grid scroll-mt-40 gap-x-10 gap-y-2 px-6 py-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12"
                    >
                      <h3 className={cn(CARD_TITLE, 'flex flex-wrap items-center gap-x-3 gap-y-1')}>
                        <Link
                          href={glossaryTermPath(item.slug)}
                          className="rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        >
                          {item.name}
                        </Link>
                        {item.badge && (
                          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-sans text-[0.75rem] font-semibold tracking-normal text-ink-muted">
                            {item.badge}
                          </span>
                        )}
                      </h3>
                      <div>
                        <p className="text-[1rem] leading-relaxed text-ink-muted text-pretty">{item.definition}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-5 text-[0.9375rem] text-ink-muted">
                          <Link href={`/lessons/${item.lessonSlug}`} className={LINK_QUIET}>
                            Lesson {item.firstTaughtLesson}
                            <ArrowRight size={14} aria-hidden="true" className={ARROW_NUDGE} />
                          </Link>
                          {item.related && <span>Related: {item.related}</span>}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <CtaCard title="Put vocabulary into structured practice" text="Every glossary term connects directly to our hands-on curriculum with interactive quizzes, mental models, and real-world product assignments.">
        <Link href="/curriculum" className={BUTTON_SECONDARY}>
          Explore the 90 lessons
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
        <Link href="/frameworks" className={BUTTON_ACCENT}>
          Explore frameworks
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </div>
  )
}
