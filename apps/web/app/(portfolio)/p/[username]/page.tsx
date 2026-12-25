import type { Metadata, Viewport } from 'next'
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
import { LearnerMarkdown } from '@/components/portfolio/LearnerMarkdown'
import { FeaturedCapstoneCard } from '@/components/portfolio/FeaturedCapstoneCard'
import { PortfolioViewBeacon } from '@/components/portfolio/PortfolioViewBeacon'
import { ArrowLeft, Lock } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { SITE_FONTS } from '@/app/site-fonts'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { BUTTON_PRIMARY, BUTTON_WHITE } from '@/components/marketing/styles'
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
export const viewport: Viewport = { themeColor: 'white' }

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
        <main className="relative z-10 flex min-h-[100dvh] flex-col p-2 md:p-4">
          <PortfolioTopBar />
          <div className="m-auto w-full max-w-md rounded-[1.25rem] bg-surface-muted px-6 py-12 text-center md:rounded-[1.625rem] md:px-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-surface text-brand">
              <Lock aria-hidden="true" className="size-7" />
            </span>
            <h1 className="mt-5 font-display text-[1.75rem] font-bold leading-tight tracking-[-0.035em] text-foreground">
              Portfolio unavailable or private
            </h1>
            <p className="mt-3 text-[1rem] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
              The profile <strong className="font-mono text-foreground">@{username}</strong> is either private, does not exist, or has been restricted by the author.
            </p>
            <Link href="/" className={cn(BUTTON_PRIMARY, 'mt-7')}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Back to {BRAND.product} home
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

  // Dynamic section renderer for user-customized order
  const renderSection = (sectionId: string) => {
    switch (sectionId) {
      case 'radar':
        return <PortfolioSkillRadar key="radar" skillRadar={skillRadar} />
      case 'progress':
        return <PortfolioProgress key="progress" progress={progress} />
      case 'capstones':
        return <PortfolioCapstones key="capstones" capstones={capstones} username={username} featuredId={featuredCapstone?.id ?? null} />
      case 'achievements':
        return <PortfolioAchievements key="achievements" user={user} earnedBadgeKeys={earnedBadgeKeys} />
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
        <PortfolioHero
          user={user}
          address={formatPortfolioShareUrl(SITE_ORIGIN, user.username).replace(/^https?:\/\//, '')}
          avatarFrame={user.avatarFrame}
          capstonesCount={capstones.length}
          hasFullCertificate={progress.totalLessonsCount > 0 && progress.completedLessonsCount >= progress.totalLessonsCount}
        />

        {/* Featured capstone first, then the learner's own section order. */}
        <div className="mx-auto max-w-[1200px] space-y-5 px-2 pt-5 md:px-10 md:pt-6">
          {featuredCapstone && (
            <FeaturedCapstoneCard capstone={featuredCapstone} username={username}>
              <LearnerMarkdown content={featuredCapstone.content} topHeading={3} className="text-[1rem]" />
            </FeaturedCapstoneCard>
          )}
          {dynamicSections.map(renderSection)}
        </div>

        <CtaCard title="Build one like this" text="90 lessons and 9 capstones, free." headingId="portfolio-cta-heading">
          <Link href="/signup" className={BUTTON_WHITE}>
            Start your portfolio
          </Link>
        </CtaCard>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
