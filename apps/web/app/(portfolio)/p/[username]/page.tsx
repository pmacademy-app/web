import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getDedupedPublicPortfolioData, DEFAULT_PORTFOLIO_LAYOUT } from '@/lib/portfolio/portfolio-db'
import { generateProfilePageJsonLd, formatPortfolioShareUrl } from '@/lib/portfolio/portfolio'
import { portfolioOgCardPath } from '@/lib/og/card-paths'
import { getPublicEarnedBadgeKeys } from '@/lib/badges/badges-db'
import { PortfolioHero, PortfolioTopBar } from '@/components/portfolio/PortfolioHero'
import { PortfolioSkillRadar } from '@/components/portfolio/PortfolioSkillRadar'
import { PortfolioProgress } from '@/components/portfolio/PortfolioProgress'
import { PortfolioCapstones } from '@/components/portfolio/PortfolioCapstones'
import { PortfolioAchievements } from '@/components/portfolio/PortfolioAchievements'
import { FeaturedCapstoneCard } from '@/components/portfolio/FeaturedCapstoneCard'
import { PortfolioViewBeacon } from '@/components/portfolio/PortfolioViewBeacon'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { SITE_FONTS } from '@/app/site-fonts'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, BUTTON_ACCENT, BUTTON_PRIMARY, BUTTON_SECONDARY } from '@/components/marketing/styles'
import { Footer } from '@/components/layout/footer'
import { cn } from '@/lib/utils'

import { safeJsonLd } from '@/lib/seo/safe-json-ld'

interface PageProps {
  params: Promise<{ username: string }>
}

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL || BRAND.siteUrl

/**
 * Cached per username (ISR, perf plan item 13), like /verify/[certificateId].
 *
 * The render is the same for every viewer: it reads no cookies, headers or search params,
 * and nothing in it depends on who is looking. The view counter, the one per-visit part,
 * runs from a client beacon (PortfolioViewBeacon) instead of during render.
 *
 * Privacy: a private or unknown portfolio renders the "unavailable" state and that is
 * cached too. Every write that changes what this page shows purges its exact path through
 * lib/portfolio/portfolio-revalidate.ts (visibility and profile saves, username changes old and new,
 * capstone submit and review, capstone reflections, account deletion), so going private
 * takes effect on the next request. The hour only bounds drift in numbers no write purges
 * for, such as XP, streak and lesson progress.
 *
 * `generateStaticParams` returning [] with `dynamicParams` prerenders nothing at build and
 * caches each portfolio on its first request.
 */
export const revalidate = 3600
export const dynamicParams = true
export async function generateStaticParams(): Promise<Array<{ username: string }>> {
  return []
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params
  const cleanUsername = username.toLowerCase()
  const portfolio = await getDedupedPublicPortfolioData(cleanUsername)

  if (!portfolio || !portfolio.user.isPortfolioPublic) {
    return {
      title: 'Private Portfolio',
      description: `This ${BRAND.fullName} learning portfolio is private.`,
      robots: { index: false, follow: false },
    }
  }

  const { name, bio, isFellow } = portfolio.user
  const shareUrl = formatPortfolioShareUrl(SITE_ORIGIN, cleanUsername)
  const ogImageUrl = `${SITE_ORIGIN}${portfolioOgCardPath(cleanUsername)}`

  const metaTitle = isFellow
    ? `${name} | Product Management Fellow at Prodily | Portfolio`
    : `${name} | Product Portfolio`

  const metaDesc = isFellow
    ? (bio
        ? `${name}, Product Management Fellow at Prodily. ${bio}`
        : `${name}, Product Management Fellow at Prodily. Explore applied Product Management capstones, continuous skill radar, and case studies on ${BRAND.fullName}.`)
    : (bio
        ? `${name}'s Product Management portfolio and applied capstones on ${BRAND.fullName}. ${bio}`
        : `Explore ${name}'s Product Management portfolio, continuous skill radar, and applied case studies on ${BRAND.fullName}.`)

  return {
    title: metaTitle,
    description: metaDesc,
    alternates: {
      canonical: shareUrl,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: 'profile',
      title: metaTitle,
      description: metaDesc,
      url: shareUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: metaTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: metaTitle,
      description: metaDesc,
      images: [ogImageUrl],
    },
  }
}

export default async function PublicPortfolioPage({ params }: PageProps) {
  const { username } = await params
  if (username !== username.toLowerCase()) {
    redirect(`/p/${username.toLowerCase()}`)
  }
  const portfolio = await getDedupedPublicPortfolioData(username.toLowerCase())

  // Private or non-existent profile state
  if (!portfolio) {
    return (
      <div className={cn(SITE_FONTS, 'bg-site relative min-h-[100dvh] text-foreground')}>
        <main className="relative z-10 flex min-h-[100dvh] items-center justify-center px-4 pb-10 pt-28">
          <PortfolioTopBar />
          <div className="w-full max-w-md rounded-[1.375rem] border border-border bg-surface p-8 text-center sm:rounded-3xl sm:p-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/20 text-foreground">
              <Lock aria-hidden="true" className="size-7" />
            </span>
            <h1 className="mt-5 font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground">
              Portfolio Unavailable or Private
            </h1>
            <p className="mt-3 text-[1rem] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
              The profile <strong className="font-mono text-foreground">@{username}</strong> is either private, does not exist, or has been restricted by the author.
            </p>
            <Link href="/" className={cn(BUTTON_PRIMARY, 'mt-7')}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Back to {BRAND.product} Home
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const { user, progress, skillRadar, capstones, featuredCapstone } = portfolio
  const layout = user.portfolioLayout || DEFAULT_PORTFOLIO_LAYOUT
  const earnedBadgeKeys = await getPublicEarnedBadgeKeys(user.id)

  // Generate ProfilePage + Person Schema JSON-LD
  const profilePageJsonLd = generateProfilePageJsonLd({
    name: user.name,
    username: user.username,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    linkedinUrl: user.linkedinUrl,
    githubUrl: user.githubUrl,
    websiteUrl: user.websiteUrl,
    siteOrigin: SITE_ORIGIN,
    isFellow: user.isFellow,
  })

  // Radar and progress share a row when the learner's order puts them side by side;
  // otherwise each takes the full width.
  const radarAt = layout.indexOf('radar')
  const progressAt = layout.indexOf('progress')
  const pairHalf = radarAt >= 0 && progressAt >= 0 && Math.abs(radarAt - progressAt) === 1
  const half = pairHalf ? '' : 'lg:col-span-2'

  // Dynamic section renderer for user-customized order
  const renderSection = (sectionId: string) => {
    switch (sectionId) {
      case 'radar':
        return <PortfolioSkillRadar key="radar" skillRadar={skillRadar} className={half} />
      case 'progress':
        return <PortfolioProgress key="progress" progress={progress} className={half} />
      case 'capstones': {
        const node = (
          <PortfolioCapstones key="capstones" capstones={capstones} username={username} featuredId={featuredCapstone?.id ?? null} />
        )
        return (
          <div key="capstones" className="pt-6 sm:pt-10 lg:col-span-2">
            {node}
          </div>
        )
      }
      case 'achievements':
        return (
          <div key="achievements" className="lg:col-span-2">
            <PortfolioAchievements user={user} earnedBadgeKeys={earnedBadgeKeys} />
          </div>
        )
      default:
        return null
    }
  }

  // Filter hero from dynamic sections so header remains anchored at top
  const dynamicSections = layout.filter((s) => s !== 'hero')

  return (
    <div className={cn(SITE_FONTS, 'bg-site relative min-h-[100dvh] text-foreground')}>
      {/* Schema.org ProfilePage & Person Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(profilePageJsonLd) }}
      />

      <PortfolioViewBeacon username={user.username} />

      <main id="main-content" className="relative z-10">
        <div className="relative">
          <PortfolioTopBar address={formatPortfolioShareUrl(SITE_ORIGIN, user.username).replace(/^https?:\/\//, '')} />
          <PortfolioHero
            user={user}
            avatarFrame={user.avatarFrame}
            capstonesCount={capstones.length}
            hasFullCertificate={progress.totalLessonsCount > 0 && progress.completedLessonsCount >= progress.totalLessonsCount}
          />
        </div>

        <div className="mx-auto max-w-[1424px] space-y-3 px-2 pt-3 sm:px-3">
          {/* Featured Deliverable Spotlight Card (if set and public) */}
          {featuredCapstone && <FeaturedCapstoneCard capstone={featuredCapstone} username={username} />}

          {/* User-Configured Section Layout */}
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-3">{dynamicSections.map(renderSection)}</div>
        </div>

        <CtaCard title="Build a portfolio like this" text="90 lessons, 9 capstones. Free, permanently." headingId="portfolio-cta-heading">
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
