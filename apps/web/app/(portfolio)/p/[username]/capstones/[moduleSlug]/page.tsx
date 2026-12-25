import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getDedupedPublicPortfolioData } from '@/lib/portfolio/portfolio-db'
import { formatCapstoneShareUrl, formatPortfolioShareUrl } from '@/lib/portfolio/portfolio'
import { buildCapstoneJsonLd, findPublicCapstone } from '@/lib/portfolio/portfolio-capstone-page'
import { capstoneOgCardPath } from '@/lib/og/card-paths'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { BRAND } from '@/lib/brand'
import { CapstoneShare } from '@/components/portfolio/CapstoneShare'
import { SITE_FONTS } from '@/app/site-fonts'
import { PageHead } from '@/components/marketing/site/page-parts'
import { LINK_QUIET, LINK_TEXT } from '@/components/marketing/styles'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'
import { cn } from '@/lib/utils'

/**
 * One public capstone as its own shareable page (Growth R5 / B13a).
 *
 * Reads the same render-deduped public portfolio data as /p/[username], so it inherits every
 * privacy rule there and shows nothing the portfolio does not. Any miss (unknown or private
 * portfolio, unknown slug, opted-out or unsubmitted capstone) is the same 404.
 */

interface PageProps {
  params: Promise<{ username: string; moduleSlug: string }>
}

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL || BRAND.siteUrl

/**
 * Cached per path (ISR, perf plan item 13), on the same terms as /p/[username]: the render
 * reads no cookies or headers and is the same for every viewer. A miss (the 404) is cached
 * too; every write that can publish, unpublish or hide a capstone purges these paths for
 * every capstone slug (lib/portfolio/portfolio-revalidate.ts).
 */
export const viewport: Viewport = { themeColor: 'white' }

export const revalidate = 3600
export const dynamicParams = true
export async function generateStaticParams(): Promise<Array<{ username: string; moduleSlug: string }>> {
  return []
}

async function load(params: PageProps['params']) {
  const { username, moduleSlug } = await params
  const cleanUsername = username.toLowerCase()
  const portfolio = await getDedupedPublicPortfolioData(cleanUsername)
  const capstone = findPublicCapstone(portfolio, moduleSlug)
  return capstone && portfolio ? { portfolio, capstone } : null
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await load(params)
  if (!found) {
    return { title: 'Case study not found', robots: { index: false, follow: false } }
  }

  const { portfolio, capstone } = found
  const { username, name } = portfolio.user
  const url = formatCapstoneShareUrl(SITE_ORIGIN, username, capstone.moduleSlug)
  const ogImageUrl = `${SITE_ORIGIN.replace(/\/$/, '')}${capstoneOgCardPath(username, capstone.moduleSlug)}`
  const title = `${capstone.title} | ${name} | Case Study`
  const description = `${name}'s ${capstone.deliverableType.toLowerCase()} for ${capstone.moduleTitle}, an applied product management capstone on ${BRAND.fullName}.`

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [ogImageUrl] },
  }
}

export default async function PublicCapstonePage({ params }: PageProps) {
  const { username, moduleSlug } = await params
  if (username !== username.toLowerCase()) {
    redirect(`/p/${username.toLowerCase()}/capstones/${moduleSlug}`)
  }
  const found = await load(params)
  if (!found) notFound()

  const { portfolio, capstone } = found
  const { name } = portfolio.user
  const portfolioUrl = formatPortfolioShareUrl(SITE_ORIGIN, username.toLowerCase())
  const pageUrl = formatCapstoneShareUrl(SITE_ORIGIN, username.toLowerCase(), capstone.moduleSlug)
  const jsonLd = buildCapstoneJsonLd({
    capstone,
    authorName: name,
    portfolioUrl,
    pageUrl,
    publisherName: BRAND.fullName,
  })
  const submitted = new Date(capstone.submittedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const pill = 'inline-flex min-h-9 items-center rounded-[0.75rem] bg-surface px-3.5 text-[0.875rem] font-medium text-foreground'
  const heading = 'font-display text-[clamp(1.6875rem,2.6vw,2rem)] font-bold leading-[1.15] tracking-[-0.03em] text-foreground'

  return (
    <div className={cn(SITE_FONTS, 'bg-site relative min-h-[100dvh] pt-[var(--launch-banner-h,0px)] text-foreground')}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2">
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content" tabIndex={-1} className="relative z-10 outline-none">
        <article>
          <PageHead
            above={
              <Link href={`/p/${encodeURIComponent(username)}`} className={cn(LINK_QUIET, 'max-w-full [overflow-wrap:anywhere]')}>
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{name}&apos;s portfolio</span>
              </Link>
            }
            title={<span className="[overflow-wrap:anywhere]">{capstone.title}</span>}
            lead={
              <span className="[overflow-wrap:anywhere]">
                Module {capstone.moduleNumber}, {capstone.moduleTitle}. By {name}
              </span>
            }
          >
            <ul className="flex flex-wrap gap-2">
              <li className={pill}>{capstone.deliverableType}</li>
              <li className={pill}>{submitted}</li>
              <li className={pill}>{capstone.wordCount.toLocaleString()} words</li>
            </ul>
            <div className="mt-5 inline-block max-w-full rounded-[1rem] bg-surface p-2">
              <CapstoneShare username={username} name={name} moduleSlug={capstone.moduleSlug} title={capstone.title} />
            </div>
          </PageHead>

          <div className="mx-auto max-w-[45rem] px-5 pb-20 pt-11 md:pb-24 md:pt-[4.5rem]">
            {capstone.learningObjectives.length > 0 && (
              <section aria-labelledby="objectives" className="mb-12 rounded-[1.25rem] bg-surface-muted p-6 md:p-8">
                <h2 id="objectives" className="font-display text-[1.3125rem] font-bold leading-tight tracking-[-0.022em] text-foreground">
                  What this case study demonstrates
                </h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[1rem] leading-relaxed text-ink-muted">
                  {capstone.learningObjectives.map((objective) => (
                    <li key={objective}>{objective}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Plain text, as on the portfolio: React escapes it, nothing is rendered as HTML. */}
            <section className="whitespace-pre-line text-[1.0625rem] leading-[1.7] text-foreground [overflow-wrap:anywhere] md:text-[1.125rem]">
              {capstone.content}
            </section>

            {capstone.reflection && (
              <section aria-labelledby="reflection" className="mt-14">
                <h2 id="reflection" className={heading}>
                  Reflection
                </h2>
                <blockquote className="mt-4 whitespace-pre-line border-l-[3px] border-brand pl-5 text-[1.0625rem] leading-relaxed text-foreground [overflow-wrap:anywhere]">
                  &ldquo;{capstone.reflection.content}&rdquo;
                </blockquote>
              </section>
            )}

            <p className="mt-14 text-center text-[0.9375rem] text-ink-muted [overflow-wrap:anywhere]">
              An applied capstone from {BRAND.fullName}.{' '}
              <Link href={`/p/${encodeURIComponent(username)}`} className={LINK_TEXT}>
                See {name}&apos;s full portfolio
              </Link>
            </p>
          </div>
        </article>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
