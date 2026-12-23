import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BRAND } from '@/lib/brand'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { getFrameworkDetailSchema, getBreadcrumbSchema } from '@/lib/schema'
import {
  getFrameworkBySlug,
  getAllFrameworkSlugs,
} from '@/config/frameworks'
import { ArrowRight, ChevronRight, ExternalLink } from 'lucide-react'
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
  LINK_QUIET,
  LINK_TEXT,
  SECTION_GAP,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { SignupLink } from '@/hooks/use-session-cta'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  return getAllFrameworkSlugs().map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const framework = getFrameworkBySlug(slug)

  if (!framework) {
    return { title: 'Framework Not Found | Prodily' }
  }

  const pageUrl = `${siteUrl}/frameworks/${framework.slug}`
  const pageTitle = `${framework.title}: Guide, Example & When to Use | Prodily`

  return {
    title: { absolute: pageTitle },
    description: framework.summary,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: { absolute: pageTitle },
      description: framework.summary,
      url: pageUrl,
      type: 'article',
      images: [
        {
          url: BRAND.assets.ogImage,
          width: BRAND.assets.ogImageDimensions.width,
          height: BRAND.assets.ogImageDimensions.height,
          alt: framework.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: { absolute: pageTitle },
      description: framework.summary,
      images: [BRAND.assets.ogImage],
    },
  }
}

export default async function FrameworkDetailPage({ params }: PageProps) {
  const { slug } = await params
  const framework = getFrameworkBySlug(slug)

  if (!framework) {
    notFound()
  }

  const jsonLd = getFrameworkDetailSchema(framework)
  const breadcrumbJsonLd = getBreadcrumbSchema([
    { name: 'Home', url: siteUrl },
    { name: 'Frameworks', url: `${siteUrl}/frameworks` },
    { name: framework.title, url: `${siteUrl}/frameworks/${framework.slug}` },
  ])

  const crumb = 'inline-flex min-h-11 items-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

  return (
    <div className="pb-16 sm:pb-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      <PageHeader
        skill="discovery"
        model="model-nodes"
        eyebrow="Product management framework"
        title={framework.title}
        lead={framework.summary}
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
                <Link href="/frameworks" className={crumb}>
                  Frameworks
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight size={14} />
              </li>
              <li aria-current="page" className="min-h-11 content-center text-foreground">
                {framework.title}
              </li>
            </ol>
          </nav>
        }
      />

      <div className={cn(BOX_WRAP, 'mt-2 space-y-3 sm:mt-3')}>
        {/* Source attribution */}
        <section
          aria-labelledby="source-attribution-heading"
          className="grid gap-4 rounded-[1.375rem] border border-border bg-surface-muted p-6 sm:rounded-3xl sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:p-12"
        >
          <h2 id="source-attribution-heading" className={cn(SECTION_TITLE, 'max-w-[12ch]')}>
            Source and origin
          </h2>
          <div className="space-y-4">
            <p className="font-display text-[1.375rem] font-bold leading-snug tracking-[-0.025em] text-foreground">
              {framework.citation.author} ({framework.citation.year || 'Origins'}). <span className="italic">{framework.citation.source}</span>.
            </p>
            <p className="max-w-[56ch] text-[1rem] leading-relaxed text-ink-muted">
              Prodily teaches and adapts this model in our product management curriculum. We did not invent it, and we credit the original
              authors and practitioners for their contribution to the product discipline.
            </p>
            {framework.citation.url && (
              <a href={framework.citation.url} target="_blank" rel="noopener noreferrer" className={cn(LINK_QUIET, 'text-primary')}>
                Read original publication
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </section>

        {/* When to use */}
        <section aria-labelledby="when-to-use-heading" className={cn(BOX, 'grid gap-4 p-6 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:p-12')}>
          <h2 id="when-to-use-heading" className={cn(SECTION_TITLE, 'max-w-[12ch]')}>
            When to use it
          </h2>
          <p className="max-w-[60ch] text-[1.125rem] leading-relaxed text-ink-muted text-pretty">{framework.whenToUse}</p>
        </section>

        {/* Worked example */}
        <section aria-labelledby="worked-example-heading" className={BOX}>
          <h2 id="worked-example-heading" className={cn(SECTION_TITLE, 'p-6 sm:p-8 lg:p-12')}>
            A worked example
          </h2>
          <dl>
            {[
              ['Scenario', framework.workedExample.scenario],
              ['Application', framework.workedExample.application],
              ['Outcome', framework.workedExample.outcome],
            ].map(([label, text]) => (
              <div key={label} className="grid gap-2 border-t border-border px-6 py-6 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 lg:px-12 lg:py-8">
                <dt className={cn(EYEBROW, 'text-tint pt-1')}>{label}</dt>
                <dd className={cn('max-w-[62ch] text-[1.125rem] leading-relaxed text-pretty', label === 'Outcome' ? 'font-semibold text-foreground' : 'text-ink-muted')}>
                  {text}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Related lessons */}
      <section aria-labelledby="related-lessons-heading" className={cn(SECTION_GAP, 'mx-auto w-full max-w-[1200px] px-5 lg:px-6')}>
        <h2 id="related-lessons-heading" className={SECTION_TITLE}>
          Taught in the curriculum
        </h2>
        <p className="mt-3 text-[1.125rem] text-ink-muted">See how this model is applied in end-to-end case studies and exercises.</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {framework.relatedLessons.map((lesson) => (
            <li key={lesson.slug}>
              <Link href={`/lessons/${lesson.slug}`} className={cn(CARD, CARD_INTERACTIVE, 'group flex min-h-24 items-center gap-4 p-4 sm:p-5')}>
                <Model name={moduleModel(Math.min(9, Math.max(1, Math.ceil(lesson.lessonNumber / 10))))} size={56} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.8125rem] font-semibold text-ink-muted">Lesson {lesson.lessonNumber}</span>
                  <span className={cn(CARD_TITLE, 'mt-0.5 block')}>{lesson.title}</span>
                </span>
                <ArrowRight size={18} aria-hidden="true" className={cn('shrink-0 text-ink-muted', ARROW_NUDGE)} />
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-t border-border pt-4">
          <Link href="/frameworks" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
            View all frameworks
          </Link>
          <Link href="/glossary" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
            Browse 470+ terms in the glossary
          </Link>
        </div>
      </section>

      <CtaCard title="Build the thinking behind the frameworks" text="Explore the full curriculum and put these mental models into practice.">
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/curriculum" className={BUTTON_ACCENT}>
          Explore the curriculum
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </div>
  )
}
