import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CtaCard, PageHeader } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, BUTTON_ACCENT, BUTTON_SECONDARY } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { ReviewsExplorer, type PublishedTestimonial } from '@/components/marketing/reviews-explorer'
import { PUBLIC_TESTIMONIALS_ENABLED } from '@/config/testimonials'
import { TestimonialsService } from '@/lib/feedback/published-testimonials'
import { ArrowRight } from 'lucide-react'

import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { SignupLink } from '@/hooks/use-session-cta'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: 'Learner Reviews',
  description:
    'Read real learner feedback about the Prodily Product Management learning experience.',
  alternates: {
    canonical: `${siteUrl}/reviews`,
  },
  openGraph: {
    title: 'Learner Reviews',
    description:
      'Read real learner feedback about the Prodily Product Management learning experience.',
    url: `${siteUrl}/reviews`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily Reviews',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Learner Reviews',
    description: 'Read what learners say about Prodily.',
    images: [BRAND.assets.ogImage],
  },
}

/**
 * Unlike the landing page this one does read data (published testimonials), so it
 * takes the smaller increase. Admins publish testimonials rarely, and the underlying
 * `getPublishedTestimonials()` is itself wrapped in `unstable_cache` with a 60s
 * revalidate — deliberately left alone, so each regeneration still picks up fresh
 * rows. Half an hour keeps new reviews appearing promptly while removing ~97% of the
 * ISR writes this page was generating.
 */
export const revalidate = 1800

export default async function ReviewsPage() {
  if (!PUBLIC_TESTIMONIALS_ENABLED) notFound()

  let initialReviews: PublishedTestimonial[] = []
  try {
    initialReviews = await TestimonialsService.getPublishedTestimonials()
  } catch {
    initialReviews = []
  }

  // No rating markup: there is no measured rating to report, and a hardcoded one is a
  // fabricated claim (homepage plan P0-5). A Product without offers, reviews or a rating
  // is invalid for rich results, so the page is described as a plain WebPage instead.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Learner Reviews | Prodily',
    description: 'Read real learner feedback about the Prodily Product Management learning experience.',
    url: `${siteUrl}/reviews`,
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <PageHeader
        skill="leadership"
        model="medal"
        eyebrow="Community feedback"
        title="What learners say about Prodily"
        lead="Real feedback from people using Prodily to build their product management skills and experience."
      />

      <ReviewsExplorer initialReviews={initialReviews} />

      <CtaCard title="Ready to build your own product experience?">
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/curriculum" className={BUTTON_ACCENT}>
          Explore the curriculum
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </div>
  )
}
