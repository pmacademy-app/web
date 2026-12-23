import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, ArrowRight, MessageSquare } from 'lucide-react'
import { getDedupedPublicPortfolioData } from '@/lib/portfolio/portfolio-db'
import { formatCapstoneShareUrl, formatPortfolioShareUrl } from '@/lib/portfolio/portfolio'
import { buildCapstoneJsonLd, findPublicCapstone } from '@/lib/portfolio/portfolio-capstone-page'
import { capstoneOgCardPath } from '@/lib/og/card-paths'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { BRAND } from '@/lib/brand'
import { CapstoneShare } from '@/components/portfolio/CapstoneShare'
import { PortfolioTopBar } from '@/components/portfolio/PortfolioHero'
import { capstoneSkillStyle } from '@/components/portfolio/FeaturedCapstoneCard'
import { SITE_FONTS } from '@/app/site-fonts'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, BUTTON_ACCENT, BUTTON_SECONDARY, EYEBROW, LINK_QUIET, PAGE_TITLE, SHADOW_PAPER } from '@/components/marketing/styles'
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

  const pill = 'inline-flex min-h-10 items-center rounded-[0.75rem] bg-surface px-4 text-[0.9375rem] font-medium text-foreground'

  return (
    <div className={cn(SITE_FONTS, 'bg-site relative min-h-[100dvh] text-foreground')}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <main id="main-content" className="relative z-10">
        <article>
          <div className="relative">
            <PortfolioTopBar address={`${BRAND.domain}/p/${username.toLowerCase()}`} />
            <header
              style={capstoneSkillStyle(capstone.competencyCluster)}
              className="bg-tint rounded-b-[1.75rem] pb-8 pt-[6.5rem] sm:rounded-b-[3rem] sm:pb-12 sm:pt-32"
            >
              <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-14 lg:px-6">
                <div className="min-w-0">
                  <Link
                    href={`/p/${encodeURIComponent(username)}`}
                    className={cn(LINK_QUIET, 'text-tint')}
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    {name}&apos;s portfolio
                  </Link>
                  <p className={cn(EYEBROW, 'text-tint mt-3 flex items-center gap-2.5')}>
                    <span aria-hidden="true" className="h-1.5 w-5 shrink-0 rounded-full bg-[var(--skill,var(--color-primary))]" />
                    Module {capstone.moduleNumber} · {capstone.moduleTitle}
                  </p>
                  <h1 className={cn(PAGE_TITLE, 'mt-4 max-w-[22ch] [overflow-wrap:anywhere]')}>{capstone.title}</h1>
                  <ul className="mt-6 flex flex-wrap gap-2">
                    <li className={pill}>{capstone.deliverableType}</li>
                    <li className={pill}>{submitted}</li>
                    <li className={pill}>{capstone.wordCount.toLocaleString()} words</li>
                    <li className={pill}>by {name}</li>
                  </ul>
                  <div className="mt-6">
                    <CapstoneShare username={username} name={name} moduleSlug={capstone.moduleSlug} title={capstone.title} />
                  </div>
                </div>
                <Model name={moduleModel(capstone.moduleNumber)} size={208} className={cn('justify-self-end max-lg:hidden', SHADOW_PAPER)} />
              </div>
            </header>
          </div>

          <div className="mx-auto max-w-[56rem] space-y-3 px-2 pt-3 sm:px-3">
            {capstone.learningObjectives.length > 0 && (
              <section aria-labelledby="objectives" className="rounded-[1.375rem] border border-border bg-surface p-6 sm:rounded-3xl sm:p-8">
                <h2 id="objectives" className="font-display text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground">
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
            <section className="whitespace-pre-line rounded-[1.375rem] border border-border bg-surface p-6 text-[1.0625rem] leading-[1.75] text-foreground [overflow-wrap:anywhere] sm:rounded-3xl sm:p-10">
              {capstone.content}
            </section>

            {capstone.reflection && (
              <section aria-labelledby="reflection" className="bg-tint rounded-[1.375rem] p-6 sm:rounded-3xl sm:p-8" style={capstoneSkillStyle(capstone.competencyCluster)}>
                <h2 id="reflection" className="flex items-center gap-2 font-display text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground">
                  <MessageSquare className="size-5 text-primary" aria-hidden="true" /> Reflection
                </h2>
                <p className="mt-3 whitespace-pre-line text-[1rem] leading-relaxed text-foreground/80 [overflow-wrap:anywhere]">
                  &ldquo;{capstone.reflection.content}&rdquo;
                </p>
              </section>
            )}

            <p className="px-2 pt-4 text-[0.9375rem] text-ink-muted">
              An applied capstone from {BRAND.fullName}.{' '}
              <Link href={`/p/${encodeURIComponent(username)}`} className="font-bold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary">
                See {name}&apos;s full portfolio
              </Link>
            </p>
          </div>
        </article>

        <CtaCard title="Build a portfolio like this" text="90 lessons, 9 capstones. Free, permanently." headingId="capstone-cta-heading">
          <Link href="/signup" className={BUTTON_SECONDARY}>
            Start learning free
            <ArrowRight aria-hidden="true" className={cn('size-4', ARROW_NUDGE)} />
          </Link>
          <Link href="/curriculum" className={BUTTON_ACCENT}>
            See the curriculum
            <ArrowRight aria-hidden="true" className={cn('size-4', ARROW_NUDGE)} />
          </Link>
        </CtaCard>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
