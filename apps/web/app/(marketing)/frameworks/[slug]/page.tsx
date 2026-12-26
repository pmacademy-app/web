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
import { ExternalLink } from 'lucide-react'
import { Breadcrumb } from '@/components/marketing/breadcrumb'
import { CtaCard, PageHead, SplitSection } from '@/components/marketing/site/page-parts'
import {
  BUTTON_GLASS,
  BUTTON_WHITE,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_QUIET,
  LINK_TEXT,
  SECTION_END,
  SHEET,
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

  const row =
    'group flex min-h-11 flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-[1.375rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      <PageHead
        title={framework.title}
        lead={framework.summary}
        above={<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Frameworks', href: '/frameworks' }, { label: framework.title }]} />}
      />

      {/* Worked example */}
      <section aria-labelledby="worked-example-heading" className={cn(CONTAINER, 'relative -mt-6 md:-mt-11')}>
        <div className={cn(SHEET, 'px-6 py-7 md:px-14 md:py-12')}>
          <h2 id="worked-example-heading" className="text-[0.875rem] text-ink-muted">
            Worked example: {framework.workedExample.scenario}
          </h2>
          <dl className="mt-6 grid gap-7">
            <div>
              <dt className="font-semibold text-primary">Application</dt>
              <dd className="mt-1.5 max-w-[40em] text-[clamp(1.125rem,1.8vw,1.5rem)] leading-normal text-foreground tabular-nums">
                {framework.workedExample.application}
              </dd>
            </div>
            <div className="border-t-2 border-brand pt-6">
              <dt className="font-semibold text-primary">Outcome</dt>
              <dd className="mt-1.5 max-w-[40em] font-display text-[clamp(1.25rem,2.2vw,1.875rem)] font-semibold leading-snug text-foreground">
                {framework.workedExample.outcome}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <SplitSection title="When to use it" headingId="when-to-use-heading">
        <p className="text-[1.1875rem] text-ink-muted text-pretty">{framework.whenToUse}</p>
      </SplitSection>

      <SplitSection title="Where it comes from" headingId="source-attribution-heading">
        <p className="text-[1.1875rem] text-foreground">
          {framework.citation.author} ({framework.citation.year || 'Origins'}). <span className="italic">{framework.citation.source}</span>.
        </p>
        <p className="mt-3 max-w-[56ch] text-ink-muted">
          Prodily teaches and adapts this model in our product management curriculum. We did not invent it, and we credit the original
          authors and practitioners for their contribution to the product discipline.
        </p>
        {framework.citation.url && (
          <a href={framework.citation.url} target="_blank" rel="noopener noreferrer" className={cn(LINK_QUIET, 'mt-2')}>
            Read original publication
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </SplitSection>

      <SplitSection title="Learn it in the curriculum" headingId="related-lessons-heading" className={SECTION_END}>
        <ul className={HAIRLINE_ROWS}>
          {framework.relatedLessons.map((lesson) => (
            <li key={lesson.slug}>
              <Link href={`/lessons/${lesson.slug}`} className={row}>
                <span className="font-display text-[1.25rem] font-semibold leading-snug text-foreground group-hover:text-primary">{lesson.title}</span>
                <span className="text-ink-muted">Lesson {lesson.lessonNumber}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-1">
          <Link href="/frameworks" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
            View all frameworks
          </Link>
          <Link href="/glossary" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
            Browse 470+ terms in the glossary
          </Link>
        </div>
      </SplitSection>

      <CtaCard title="Build the thinking behind the frameworks" text="Explore the full curriculum and put these mental models into practice.">
        <SignupLink className={BUTTON_WHITE}>Start learning free</SignupLink>
        <Link href="/curriculum" className={BUTTON_GLASS}>
          Explore the curriculum
        </Link>
      </CtaCard>
    </div>
  )
}
