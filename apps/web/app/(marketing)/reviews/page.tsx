import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from '@/components/marketing/styles'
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
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <div className="container mx-auto px-5 lg:px-8 pt-24 pb-20 lg:pt-32 lg:pb-28 max-w-6xl space-y-12">
        
        {/* ── Page Header ───────────────────────────────────────────────── */}
        <header className="space-y-4 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-primary">
            <span>COMMUNITY FEEDBACK</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold text-foreground tracking-[-0.03em] leading-[1.12]">
            What learners say about Prodily.
          </h1>

          <p className="text-base sm:text-lg text-ink-muted leading-relaxed">
            Real feedback from people using Prodily to build their product management skills and experience.
          </p>
        </header>

        {/* ── Dynamic Reviews Explorer ──────────────────────────────────── */}
        <ReviewsExplorer initialReviews={initialReviews} />

        {/* ── Bottom CTA ────────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-surface p-8 sm:p-12 shadow-xs space-y-6">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
              Ready to build your own product experience?
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <SignupLink
              className={BUTTON_PRIMARY}
            >
              <span>Start Learning Free</span>
              <ArrowRight size={16} aria-hidden="true" />
            </SignupLink>

            <Link
              href="/curriculum"
              className={BUTTON_SECONDARY}
            >
              Explore Curriculum
            </Link>
          </div>
        </section>

      </div>
    </div>
  )
}
