import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, BUTTON_ACCENT, BUTTON_SECONDARY } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { FAQ_ITEMS } from '@/config/content'
import { FAQExplorer } from '@/components/marketing/faq-explorer'
import { ArrowRight } from 'lucide-react'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    "Answers about Prodily's curriculum, capstones, portfolio, access, learning experience, and who the program is designed for.",
  alternates: {
    canonical: `${siteUrl}/faq`,
  },
  openGraph: {
    title: 'Frequently Asked Questions | Prodily',
    description:
      "Answers about Prodily's curriculum, capstones, portfolio, access, learning experience, and who the program is designed for.",
    url: `${siteUrl}/faq`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily FAQ',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Frequently Asked Questions | Prodily',
    description: 'Frequently asked questions about the free 90-lesson Prodily curriculum.',
    images: [BRAND.assets.ogImage],
  },
}

export default function FAQPage() {
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }} />

      <FAQExplorer
        header={{
          eyebrow: 'Support and details',
          title: 'Frequently asked questions',
          lead: 'Everything you need to know about the curriculum, applied work, portfolio, and access.',
        }}
      />

      {/* Server-rendered FAQ fallback for non-JS clients and crawlers */}
      <noscript>
        <div className="mx-auto max-w-[47.5rem] space-y-3 px-5 pt-8">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} open className="rounded-[1.75rem] border border-border bg-surface p-6 text-foreground">
              <summary className="cursor-pointer text-body-lg font-bold focus:outline-none">{item.question}</summary>
              <p className="mt-3 text-body text-ink-muted leading-relaxed">{item.answer}</p>
            </details>
          ))}
        </div>
      </noscript>

      <CtaCard title="Still have a question?" text="Get in touch and we'll help you find the answer.">
        <Link href="/contact" className={BUTTON_SECONDARY}>
          Get in touch
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
        <Link href="/curriculum" className={BUTTON_ACCENT}>
          Explore the curriculum
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </div>
  )
}
