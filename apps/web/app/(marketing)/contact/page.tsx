import type { Metadata } from 'next'
import Link from 'next/link'
import { ContactForm } from '@/components/contact/ContactForm'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { BRAND } from '@/lib/brand'
import { ArrowRight } from 'lucide-react'
import { SignupLink } from '@/hooks/use-session-cta'
import { CtaCard, PageHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BOX_WRAP,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CARD_TITLE,
  LINK_QUIET,
  skillAccent,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: 'Contact Prodily',
  description:
    'Have a question, need support, or want to share feedback? Contact the Prodily team.',
  alternates: {
    canonical: `${siteUrl}/contact`,
  },
  openGraph: {
    title: 'Contact Prodily',
    description:
      'Have a question, need support, or want to share feedback? Contact the Prodily team.',
    url: `${siteUrl}/contact`,
    type: 'website',
    images: [{
      url: BRAND.assets.ogImage,
      width: BRAND.assets.ogImageDimensions.width,
      height: BRAND.assets.ogImageDimensions.height,
      alt: 'Prodily',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Prodily',
    description: 'Get in touch with the Prodily team.',
    images: [BRAND.assets.ogImage],
  },
}

const SIDE_CARD = 'flex flex-col gap-4 rounded-[1.75rem] p-6 sm:p-8'

export default function ContactPage() {
  return (
    <div>
      <PageHeader
        skill="discovery"
        model="module-2"
        eyebrow="Get in touch"
        title="Have a question? Let's talk"
        lead="Questions about the curriculum, a technical issue, feedback, or something else? Send us a message and we'll get back to you."
      />

      <div className={cn(BOX_WRAP, 'mt-2 grid gap-3 sm:mt-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start')}>
        <ContactForm />

        <div className="space-y-3">
          <section style={skillAccent('discovery')} className={cn(SIDE_CARD, 'bg-tint')}>
            <h2 className={cn(CARD_TITLE, 'text-[1.5rem]')}>Need direct support?</h2>
            <p className="text-[1rem] leading-relaxed text-foreground/80">
              Email us if you&apos;re stuck, found a problem, or have a question about the curriculum.
            </p>
            <a href={`mailto:${BRAND.supportEmail}`} className={cn(LINK_QUIET, 'self-start text-primary text-[1.0625rem]')}>
              {BRAND.supportEmail}
            </a>
            <div className="border-t border-foreground/10 pt-4">
              <p className="mb-3 text-[0.9375rem] font-semibold text-foreground">Follow along</p>
              <SocialLinks />
            </div>
          </section>

          <section style={skillAccent('leadership')} className={cn(SIDE_CARD, 'bg-tint')}>
            <h2 className={cn(CARD_TITLE, 'text-[1.5rem]')}>Support our mission</h2>
            <p className="text-[1rem] leading-relaxed text-foreground/80">
              {BRAND.fullName} is 100% free. If our curriculum helped you build product skills or start your career, consider supporting us.
            </p>
            <Link href={BRAND.social.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_ACCENT, 'self-start')}>
              Buy Me a Coffee
            </Link>
          </section>

          <section className={cn(SIDE_CARD, 'bg-surface-muted')}>
            <h2 className={cn(CARD_TITLE, 'text-[1.5rem]')}>Looking for a quick answer?</h2>
            <p className="text-[1rem] leading-relaxed text-foreground/80">Browse the most common questions about Prodily.</p>
            <Link href="/faq" className={cn(LINK_QUIET, 'self-start text-primary')}>
              View FAQs
              <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
            </Link>
          </section>
        </div>
      </div>

      <CtaCard title="Ready to start building?" text="Create a free account and start with lesson 1. Free, permanently.">
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/lessons/lesson-001" className={BUTTON_ACCENT}>
          Read lesson 1
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </div>
  )
}
