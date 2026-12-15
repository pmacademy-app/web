import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react'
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

  return (
    <article className="container mx-auto px-5 lg:px-8 pt-24 pb-20 lg:pt-32 lg:pb-28 max-w-3xl space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(termSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />

      <nav aria-label="Breadcrumb" className="text-xs font-mono text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-primary hover:underline">Home</Link>
          </li>
          <li aria-hidden="true"><ChevronRight size={12} /></li>
          <li>
            <Link href="/glossary" className="hover:text-primary hover:underline">Glossary</Link>
          </li>
          <li aria-hidden="true"><ChevronRight size={12} /></li>
          <li aria-current="page" className="text-foreground">{plainGlossaryText(item.displayName)}</li>
        </ol>
      </nav>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {item.badge && item.displayName === item.name && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-muted text-ink-muted border border-border">
              {item.badge}
            </span>
          )}
          {difficulty && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-muted text-ink-muted border border-border">
              {difficulty}
            </span>
          )}
        </div>
        <h1 className="text-4xl sm:text-5xl font-semibold text-foreground tracking-[-0.03em] leading-[1.12]">
          {plainGlossaryText(item.displayName)}
        </h1>
        <p className="text-lg sm:text-xl text-foreground leading-relaxed">{definition}</p>
      </header>

      <section aria-labelledby="first-taught" className="rounded-xl border border-border bg-surface/60 p-5 space-y-2">
        <h2 id="first-taught" className="text-sm font-semibold text-foreground">First taught in</h2>
        <Link
          href={`/lessons/${item.lessonSlug}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <span>Lesson {item.firstTaughtLesson}</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related-terms" className="space-y-3">
          <h2 id="related-terms" className="text-sm font-semibold text-foreground">Related terms</h2>
          <ul className="flex flex-wrap gap-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={glossaryTermPath(r.slug)}
                  className="inline-flex items-center px-3 py-1.5 rounded-lg border border-border bg-surface text-sm text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-surface p-8 shadow-xs space-y-4">
        <h2 className="text-2xl font-semibold text-foreground tracking-tight">
          Put {plainGlossaryText(item.name)} into practice.
        </h2>
        <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
          Learn it in context with interactive lessons, quizzes, and real product assignments.
        </p>
        <Link
          href={glossarySignupHref(item.slug)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow hover:bg-primary/95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span>Start learning free</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </section>

      <p className="text-sm">
        <Link href="/glossary" className="text-primary font-medium hover:underline">
          Back to the full glossary
        </Link>
      </p>
    </article>
  )
}
