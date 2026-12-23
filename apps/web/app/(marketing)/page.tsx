import type { Metadata } from 'next'

import { PageAnalytics } from '@/components/marketing/page-analytics'
import { SectionViewTracker } from '@/components/marketing/section-view-tracker'
import { HeroSection } from '@/components/marketing/sections/hero'
import { PortfolioSection } from '@/components/marketing/sections/portfolio'
import { WhatYouLeaveWithSection } from '@/components/marketing/sections/what-you-leave-with'
import { FactsSection } from '@/components/marketing/sections/facts'
import { HowItWorksSection } from '@/components/marketing/sections/how-it-works'
import { CurriculumSection } from '@/components/marketing/sections/curriculum'
import { WhySection } from '@/components/marketing/sections/why'
import { PublishedTestimonialsSection } from '@/components/marketing/sections/published-testimonials'
import { HomeFaqSection } from '@/components/marketing/sections/home-faq'
import { FinalCTASection } from '@/components/marketing/sections/final-cta'
import { BRAND } from '@/lib/brand'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  alternates: {
    canonical: siteUrl,
  },
}

/**
 * Marketing landing page.
 *
 * In order: the hero landscape, the nine-module path and the document each module ends
 * in, how a lesson works, the public portfolio, what is inside, what you leave with, why
 * Prodily, published testimonials, the FAQ, and the closing landscape.
 * Every section is a server component. The client code is the analytics islands and
 * `site/switchers.tsx`, which changes the path and the portfolio every two seconds. Each
 * section marks itself with a `data-home-section` attribute (the skill radar and the
 * sample lessons are marked cells inside how-it-works), and the single
 * `SectionViewTracker` reports a view event once per section.
 *
 * `PublishedTestimonialsSection` renders only when at least three real approved rows
 * exist, and the sample lessons cell renders nothing if its data is unavailable, so the
 * page closes up rather than showing empty shells. The learning loop reads a real public
 * lesson and falls back to static visuals if it cannot.
 *
 * The homepage FAQ is visible content only and carries no FAQPage JSON-LD: `/faq`
 * already marks up the same questions, and duplicate FAQPage markup across URLs is
 * discouraged.
 *
 * The hourly revalidate is a ceiling: the testimonials query carries a shorter cache
 * of its own, and Next uses the shortest revalidate on the page.
 */
export const revalidate = 3600

export default function MarketingPage() {
  return (
    <>
      <PageAnalytics />
      <SectionViewTracker />

      <HeroSection />
      <CurriculumSection />
      <HowItWorksSection />
      <PortfolioSection />
      <FactsSection />
      <WhatYouLeaveWithSection />
      <WhySection />
      <PublishedTestimonialsSection />
      <HomeFaqSection />
      <FinalCTASection />
    </>
  )
}
