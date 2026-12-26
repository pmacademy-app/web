import Image from 'next/image'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { getAboutPageSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { CtaCard, PageHead, SplitSection } from '@/components/marketing/site/page-parts'
import {
  BUTTON_GLASS,
  BUTTON_WHITE,
  CARD_TITLE,
  CONTAINER,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SECTION_GAP,
  SECTION_LEAD,
  SPLIT_TITLE,
  TINT_PANEL,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { SignupLink } from '@/hooks/use-session-cta'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: 'About Prodily',
  description:
    "Learn why Prodily exists and how we're making structured product management education more accessible.",
  alternates: {
    canonical: `${siteUrl}/about`,
  },
  openGraph: {
    title: 'About Prodily',
    description:
      "Learn why Prodily exists and how we're making structured product management education more accessible.",
    url: `${siteUrl}/about`,
    type: 'website',
    images: [{
      url: BRAND.assets.ogImage,
      width: BRAND.assets.ogImageDimensions.width,
      height: BRAND.assets.ogImageDimensions.height,
      alt: 'About Prodily',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Prodily',
    description: 'Learn why Prodily exists and our mission to make PM education accessible.',
    images: [BRAND.assets.ogImage],
  },
}

const PRINCIPLES = [
  {
    title: 'Depth over gimmicks',
    text: 'Interactive mechanics support serious product thinking. The goal is better judgment, not more badges.',
  },
  {
    title: 'Free access to the core curriculum',
    text: 'The core 90-lesson curriculum is free, permanently, without paywalled lessons blocking the learning path.',
  },
  {
    title: 'Proof of skill',
    text: 'Learning should leave you with work you can explain, refine, and showcase, not only a completion credential.',
  },
  {
    title: "Respect the learner's time",
    text: 'Clear progression, estimated reading times, and focused formats help you make steady progress.',
  },
] as const

const PROCESS = [
  {
    title: 'Research',
    text: 'Concepts start from established product frameworks, credited to the people who created them.',
  },
  {
    title: 'Practice',
    text: 'Lessons pair each idea with questions, realistic scenarios and something to apply straight away.',
  },
  {
    title: 'Upkeep',
    text: 'Every lesson shows the date it was last updated.',
  },
] as const

function Rows({ items }: { items: readonly { title: string; text: string }[] }) {
  return (
    <ul className={HAIRLINE_ROWS}>
      {items.map((item) => (
        <li key={item.title} className="grid gap-2 py-[1.625rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <h3 className={CARD_TITLE}>{item.title}</h3>
          <p className="text-ink-muted text-pretty">{item.text}</p>
        </li>
      ))}
    </ul>
  )
}

export default function AboutPage() {
  const aboutSchema = getAboutPageSchema()

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(aboutSchema) }} />

      <PageHead
        tone="sky"
        title="Make serious product management education accessible to everyone"
        lead="A structured way to learn, practice and build proof of your product thinking, without putting the core curriculum behind a paywall."
      />

      <section aria-label="Why we built it" className={cn(CONTAINER, SECTION_GAP)}>
        <p className="max-w-[24em] font-display text-[clamp(1.625rem,3.1vw,2.75rem)] font-semibold leading-[1.22] tracking-[-0.03em] text-foreground text-balance">
          There was no structured way to prepare for product management. Free content has no order, and bootcamps cost too much.
          Prodily is one path, from your first lesson to work you can show.
        </p>
      </section>

      <SplitSection title="Four principles" headingId="principles-heading">
        <Rows items={PRINCIPLES} />
      </SplitSection>

      <section aria-labelledby="founder-heading" className={cn(CONTAINER, SECTION_GAP)}>
        <div className={cn(TINT_PANEL, 'grid gap-6 p-6 sm:p-10 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-[clamp(2rem,6vw,5.5rem)] lg:p-16')}>
          <div>
            <h2 id="founder-heading" className={SPLIT_TITLE}>
              Built by Aditya Gangwani
            </h2>
            <Image
              src="/marketing/site/aditya-gangwani.webp"
              alt="Aditya Gangwani"
              width={880}
              height={1100}
              sizes="(min-width: 48rem) 18rem, 60vw"
              className="mt-6 h-auto w-full max-w-[16rem] rounded-2xl"
            />
          </div>
          <div className="space-y-[1.125rem]">
            <p className={SECTION_LEAD}>
              Aditya is the founder of Prodily, built the 90 lessons and the site, and keeps improving both with what learners say.
            </p>
            <p className={SECTION_LEAD}>Prodily is an independent effort.</p>
            <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
              adityagangwani.me
            </a>
          </div>
        </div>
      </section>

      <SplitSection title="How a lesson is made" headingId="process-heading">
        <Rows items={PROCESS} />
      </SplitSection>

      <CtaCard title="Read the first lesson, then decide" text="90 lessons and 9 capstones, free.">
        <Link href="/lessons/lesson-001" className={BUTTON_WHITE}>
          Read lesson 1
        </Link>
        <SignupLink className={BUTTON_GLASS}>Create a free account</SignupLink>
      </CtaCard>
    </div>
  )
}
