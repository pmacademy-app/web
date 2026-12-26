import type { Metadata } from 'next'

import { PageAnalytics } from '@/components/marketing/page-analytics'
import { SectionViewTracker } from '@/components/marketing/section-view-tracker'
import { HeroSection } from '@/components/marketing/sections/hero'
import { PortfolioSection } from '@/components/marketing/sections/portfolio'
import { CurriculumSection } from '@/components/marketing/sections/curriculum'
import { ExampleSection } from '@/components/marketing/sections/example'
import { FellowSection } from '@/components/marketing/sections/fellow'
import { FounderSection } from '@/components/marketing/sections/founder'
import { LearnersSection } from '@/components/marketing/sections/learners'
import { HowItWorksSection } from '@/components/marketing/sections/how-it-works'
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
 * Marketing landing page. Ten sections: the hero with its product window, how it
 * works, a finished example document, the path, the portfolio, the learners list, PM Fellow, the founder, the
 * questions and the closing sky. `PublishedTestimonialsSection` renders only
 * when at least three real approved rows exist, and `LearnersSection` only when three
 * learners are listed.
 *
 * Sections are server components. The client code is the analytics islands, the product
 * window's tabs and the module picker. Each section marks itself with a
 * `data-home-section` attribute, and the single `SectionViewTracker` reports a view event
 * once per section.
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
      <HowItWorksSection />
      <ExampleSection />
      <CurriculumSection />
      <PortfolioSection />
      <LearnersSection />
      <FellowSection />
      <FounderSection />
      <PublishedTestimonialsSection />
      <HomeFaqSection />
      <FinalCTASection />
    </>
  )
}
