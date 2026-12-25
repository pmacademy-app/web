import type { Metadata } from 'next'
import Link from 'next/link'
import { ContactForm } from '@/components/contact/ContactForm'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { BRAND } from '@/lib/brand'
import { PageHead } from '@/components/marketing/site/page-parts'
import { BUTTON_SECONDARY, BUTTON_SMALL, CONTAINER, LINK_TEXT, SECTION_END, TINT_PANEL } from '@/components/marketing/styles'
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

const SIDE_HEADING = 'font-display text-[1.25rem] font-bold leading-tight tracking-[-0.022em] text-foreground'
const SIDE_LINK = cn(LINK_TEXT, 'inline-flex min-h-11 items-center')

export default function ContactPage() {
  return (
    <div>
      <PageHead
        title="Have a question? Let's talk"
        lead="The curriculum, a technical issue, feedback, or something else. Send a message and we'll reply to the email you give."
      />

      <div className={cn(CONTAINER, 'relative -mt-5 md:-mt-11 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_18.75rem] lg:gap-[5.5rem]')}>
        <ContactForm />

        <div className="space-y-10 text-[1rem] lg:pt-[5.75rem]">
          <section>
            <h2 className={SIDE_HEADING}>Need direct support?</h2>
            <p className="mt-1.5 text-ink-muted">Email us if you&apos;re stuck, found a problem, or have a question about the curriculum.</p>
            <a href={`mailto:${BRAND.supportEmail}`} className={SIDE_LINK}>
              {BRAND.supportEmail}
            </a>
          </section>

          <section>
            <h2 className={cn(SIDE_HEADING, 'mb-3')}>Follow along</h2>
            <SocialLinks named className="flex-wrap" />
          </section>

          <section>
            <h2 className={SIDE_HEADING}>Support the mission</h2>
            <p className="mt-1.5 text-ink-muted">{BRAND.fullName} is free. If it helped you, you can help keep it going.</p>
            <Link href={BRAND.social.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={SIDE_LINK}>
              Buy Me a Coffee
            </Link>
          </section>
        </div>
      </div>

      <div className={cn(CONTAINER, SECTION_END, 'pt-[5.5rem]')}>
        <section className={cn(TINT_PANEL, 'flex flex-wrap items-center justify-between gap-5 p-8 sm:px-10')}>
          <div>
            <h2 className={SIDE_HEADING}>Looking for a quick answer?</h2>
            <p className="mt-1 text-ink-muted">Browse the most common questions about Prodily.</p>
          </div>
          <Link href="/faq" className={cn(BUTTON_SECONDARY, BUTTON_SMALL)}>
            View the FAQ
          </Link>
        </section>
      </div>
    </div>
  )
}
