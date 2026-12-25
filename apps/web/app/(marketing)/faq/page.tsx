import type { Metadata } from 'next'
import Link from 'next/link'
import { BUTTON_PRIMARY, BUTTON_SMALL, SECTION_END, TINT_PANEL } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { FAQ_ITEMS } from '@/config/content'
import { FAQExplorer } from '@/components/marketing/faq-explorer'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { cn } from '@/lib/utils'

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
          title: 'Questions, answered',
          lead: 'The curriculum, the applied work, the portfolio, and what is free.',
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

      <div className={cn('mx-auto w-full max-w-[920px] px-5 pt-16 md:px-10', SECTION_END)}>
        <section className={cn(TINT_PANEL, 'flex flex-wrap items-center justify-between gap-5 p-8 sm:px-10')}>
          <div>
            <h2 className="font-display text-[1.375rem] font-bold leading-tight tracking-[-0.022em] text-foreground">Still have a question?</h2>
            <p className="mt-1 text-ink-muted">Get in touch and we&apos;ll help you find the answer.</p>
          </div>
          <Link href="/contact" className={cn(BUTTON_PRIMARY, BUTTON_SMALL)}>
            Get in touch
          </Link>
        </section>
      </div>
    </div>
  )
}
