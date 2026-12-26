import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Breadcrumb } from '@/components/marketing/breadcrumb'
import { CtaCard, PageHead, SplitSection } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE, HAIRLINE_ROWS, SECTION_END } from '@/components/marketing/styles'
import { getFrameworkBySlug } from '@/config/frameworks'
import { MODULE_META_LIST } from '@/lib/curriculum/module-meta'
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
  withFullStop,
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
  const badge = item.badge && item.displayName === item.name ? item.badge : null
  const lessonModule = MODULE_META_LIST[Math.ceil(item.firstTaughtLesson / 10) - 1]
  const framework = getFrameworkBySlug(item.slug)

  const rows = [
    { href: `/lessons/${item.lessonSlug}`, title: `First taught in lesson ${item.firstTaughtLesson}`, note: lessonModule?.title },
    ...related.map((r) => ({ href: glossaryTermPath(r.slug), title: r.name, note: 'Related term' })),
    ...(framework ? [{ href: `/frameworks/${framework.slug}`, title: framework.title, note: 'Framework' }] : []),
  ]

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(termSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />

      <PageHead
        title={name}
        above={<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Glossary', href: '/glossary' }, { label: name }]} />}
      >
        <p className="max-w-[26em] font-display text-[clamp(1.4375rem,2.3vw,2rem)] font-medium leading-[1.34] tracking-[-0.022em] text-foreground text-pretty">
          {withFullStop(definition)}
        </p>
        {(badge || difficulty) && <p className="mt-7 text-ink-muted">{[badge, difficulty].filter(Boolean).join('. ')}.</p>}
      </PageHead>

      <SplitSection title="Where to go next" headingId="where-next" className={SECTION_END}>
        <ul className={HAIRLINE_ROWS}>
          {rows.map((row) => (
            <li key={row.href}>
              <Link
                href={row.href}
                className="group flex min-h-11 flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-[1.375rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="font-display text-[1.25rem] font-semibold leading-snug text-foreground group-hover:text-primary">{row.title}</span>
                <span className="text-ink-muted">{row.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </SplitSection>

      <CtaCard title={`See ${plainGlossaryText(item.name)} in a lesson`} text={`Lesson ${item.firstTaughtLesson} teaches it with examples and a quiz. The course is free.`}>
        <Link href={glossarySignupHref(item.slug)} className={BUTTON_WHITE}>
          Create a free account
        </Link>
        <Link href="/glossary" className={BUTTON_GLASS}>
          Back to the full glossary
        </Link>
      </CtaCard>
    </article>
  )
}
