import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { CtaCard, PageHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BOX,
  BOX_WRAP,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CARD,
  CARD_INTERACTIVE,
  CARD_TITLE,
  EYEBROW,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { BRAND } from '@/lib/brand'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { getBreadcrumbSchema, getGlossaryTermSchema } from '@/lib/schema'
import {
  fetchGlossaryData,
  getGlossaryTermDescription,
  getGlossaryTermTitle,
  glossarySignupHref,
  glossaryTermPath,
  isIndexableGlossaryTerm,
  plainGlossaryText,
  resolveRelatedTerms,
} from '@/lib/glossary'

// Only slugs from generateStaticParams exist; anything else is a 404.
export const dynamicParams = false

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  const terms = await fetchGlossaryData()
  return terms.map((t) => ({ slug: t.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const terms = await fetchGlossaryData()
  const item = terms.find((t) => t.slug === slug)
  if (!item) return { title: 'Term Not Found', robots: { index: false, follow: false } }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const canonicalUrl = `${siteUrl}${glossaryTermPath(slug)}`
  const title = getGlossaryTermTitle(item.displayName)
  const description = getGlossaryTermDescription(item)
  const indexable = isIndexableGlossaryTerm(item)

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title: { absolute: title },
      description,
      url: canonicalUrl,
      type: 'article',
      images: [
        {
          url: `${siteUrl}${BRAND.assets.ogImage}`,
          width: BRAND.assets.ogImageDimensions.width,
          height: BRAND.assets.ogImageDimensions.height,
          alt: item.displayName,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: { absolute: title },
      description,
      images: [`${siteUrl}${BRAND.assets.ogImage}`],
    },
  }
}

export default async function GlossaryTermPage({ params }: PageProps) {
  const { slug } = await params
  const terms = await fetchGlossaryData()
  const item = terms.find((t) => t.slug === slug)
  if (!item) notFound()

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const definition = plainGlossaryText(item.definition)
  const related = resolveRelatedTerms(item.related, terms, item.slug)
  const difficulty = item.difficulty && /^[1-9]$/.test(item.difficulty) ? `Difficulty ${item.difficulty} of 3` : null

  const termSchema = getGlossaryTermSchema({
    name: plainGlossaryText(item.displayName),
    definition,
    slug: item.slug,
    lessonNumber: item.firstTaughtLesson,
  })
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: siteUrl },
    { name: 'Glossary', url: `${siteUrl}/glossary` },
    { name: plainGlossaryText(item.displayName), url: `${siteUrl}${glossaryTermPath(item.slug)}` },
  ])

  const name = plainGlossaryText(item.displayName)
  const crumb = 'inline-flex min-h-11 items-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(termSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />

      <PageHeader
        skill="strategy"
        eyebrow="Glossary"
        title={name}
        above={
          <nav aria-label="Breadcrumb" className="text-[0.9375rem] font-semibold text-ink-muted">
            <ol className="flex flex-wrap items-center gap-x-1">
              <li>
                <Link href="/" className={crumb}>
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight size={14} />
              </li>
              <li>
                <Link href="/glossary" className={crumb}>
                  Glossary
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight size={14} />
              </li>
              <li aria-current="page" className="min-h-11 content-center text-foreground">
                {name}
              </li>
            </ol>
          </nav>
        }
      >
        {(item.badge && item.displayName === item.name) || difficulty ? (
          <ul className="flex flex-wrap gap-2">
            {item.badge && item.displayName === item.name && (
              <li className="rounded-full bg-surface px-3 py-1 text-[0.8125rem] font-semibold text-foreground/80">{item.badge}</li>
            )}
            {difficulty && <li className="rounded-full bg-surface px-3 py-1 text-[0.8125rem] font-semibold text-foreground/80">{difficulty}</li>}
          </ul>
        ) : null}
      </PageHeader>

      <div className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
        <div className={cn(BOX, 'p-6 sm:p-10 lg:p-14')}>
          <p className={EYEBROW}>Definition</p>
          <p className="mt-4 max-w-[34ch] font-display text-[clamp(1.5rem,2.8vw,2.375rem)] font-bold leading-[1.22] tracking-[-0.03em] text-foreground text-pretty">
            {definition}
          </p>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section aria-labelledby="first-taught">
            <Link
              href={`/lessons/${item.lessonSlug}`}
              className={cn(CARD, CARD_INTERACTIVE, 'group flex h-full items-center gap-5 p-5 sm:p-7')}
            >
              <Model name={moduleModel(Math.min(9, Math.max(1, Math.ceil(item.firstTaughtLesson / 10))))} size={72} />
              <span className="min-w-0 flex-1">
                <h2 id="first-taught" className={EYEBROW}>
                  First taught in
                </h2>
                <span className={cn(CARD_TITLE, 'mt-1.5 block text-[1.5rem]')}>Lesson {item.firstTaughtLesson}</span>
              </span>
              <ArrowRight size={20} aria-hidden="true" className={cn('shrink-0 text-ink-muted', ARROW_NUDGE)} />
            </Link>
          </section>

          {related.length > 0 && (
            <section aria-labelledby="related-terms" className={cn(CARD, 'p-5 sm:p-7')}>
              <h2 id="related-terms" className={EYEBROW}>
                Related terms
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link
                      href={glossaryTermPath(r.slug)}
                      className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface-muted px-4 text-[1rem] font-semibold text-foreground transition-colors duration-200 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {r.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <CtaCard title={`Put ${plainGlossaryText(item.name)} into practice`} text="Learn it in context with interactive lessons, quizzes, and real product assignments.">
        <Link href={glossarySignupHref(item.slug)} className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
        <Link href="/glossary" className={BUTTON_ACCENT}>
          Back to the full glossary
        </Link>
      </CtaCard>
    </article>
  )
}
