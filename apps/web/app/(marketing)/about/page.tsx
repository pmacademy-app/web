import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { getAboutPageSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { ArrowRight } from 'lucide-react'
import { Model } from '@/components/marketing/site/art'
import { CtaCard, Eyebrow, LandscapeHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BOX_WRAP,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CARD_TITLE,
  LINK_TEXT,
  SECTION_GAP,
  SECTION_LEAD,
  SECTION_TITLE,
  skillAccent,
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
    skill: 'strategy',
    title: 'Depth over gimmicks',
    text: 'Interactive mechanics support serious product thinking. The goal is better judgment, not more badges.',
  },
  {
    skill: 'discovery',
    title: 'Free access to the core curriculum',
    text: 'The core 90-lesson curriculum is free, permanently, without paywalled lessons blocking the learning path.',
  },
  {
    skill: 'design',
    title: 'Proof of skill',
    text: 'Learning should leave you with work you can explain, refine, and showcase, not only a completion credential.',
  },
  {
    skill: 'leadership',
    title: "Respect the learner's time",
    text: 'Clear progression, estimated reading times, and focused learning formats help learners make steady progress without unnecessary friction.',
  },
] as const

const PROCESS = [
  {
    title: 'Practical research',
    text: 'Concepts originate from proven product frameworks and real tech environments, never ungrounded theory or AI regurgitation.',
  },
  {
    title: 'Applied practice',
    text: 'Every lesson couples mental models with interactive questions, realistic scenarios, and actionable takeaways learners can apply immediately.',
  },
  {
    title: 'Continuous maintenance',
    text: 'Lessons display their latest update date. Content is periodically audited against emerging product methodologies, AI workflows, and learner feedback.',
  },
] as const

const BLOCK = cn(SECTION_GAP, 'mx-auto w-full max-w-[1200px] px-5 lg:px-6')

export default function AboutPage() {
  const aboutSchema = getAboutPageSchema()

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(aboutSchema) }} />

      <LandscapeHeader
        landscape="trailhead"
        title="Make serious product management education accessible to everyone"
        lead="Prodily exists to give aspiring product managers a structured way to learn, practice, and build proof of their product thinking without putting the core curriculum behind a paywall."
      />

      {/* The belief */}
      <section aria-label="Why we built it" className="relative z-10 -mt-8 sm:-mt-10">
        <div className={BOX_WRAP}>
          <div className="grid gap-8 rounded-[1.75rem] border border-border bg-surface-muted p-6 sm:rounded-[2.5rem] sm:p-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14 lg:p-14">
            <p className="font-display text-[clamp(1.5rem,2.8vw,2.375rem)] font-bold leading-[1.18] tracking-[-0.035em] text-foreground text-balance">
              Learning product management shouldn&apos;t require choosing between scattered free resources and an expensive program before
              you can even discover whether product is the right path for you.
            </p>
            <p className="text-[1.125rem] leading-relaxed text-ink-muted text-pretty lg:pt-2">
              Prodily brings the structure of a complete curriculum together with interactive practice and applied capstones, so learning
              doesn&apos;t stop at understanding a framework: it continues into doing the work.
            </p>
          </div>
        </div>
      </section>

      {/* Principles */}
      <section aria-labelledby="principles-heading" className={BLOCK}>
        <h2 id="principles-heading" className={SECTION_TITLE}>
          Our four product principles
        </h2>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((principle, index) => (
            <li
              key={principle.title}
              style={skillAccent(principle.skill)}
              className="flex min-w-0 flex-col gap-10 rounded-[1.75rem] bg-tint p-6 sm:p-7"
            >
              <span aria-hidden="true" className="text-tint font-display text-[4.5rem] font-extrabold leading-none tracking-[-0.06em]">
                {index + 1}
              </span>
              <div className="mt-auto">
                <h3 className={cn(CARD_TITLE, 'text-tint text-[1.375rem]')}>{principle.title}</h3>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-foreground/75 text-pretty">{principle.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Founder */}
      <section aria-labelledby="founder-heading" className={cn(SECTION_GAP, BOX_WRAP)}>
        <div
          style={skillAccent('discovery')}
          className="grid gap-2 rounded-[1.75rem] bg-tint p-2 sm:gap-3 sm:rounded-[2.5rem] sm:p-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <div className="flex min-h-[16rem] items-center justify-center rounded-[1.375rem] bg-tint-strong sm:rounded-[2rem]">
            <Model name="model-lesson" size={192} className="shadow-[0_24px_48px_-24px_color-mix(in_srgb,var(--color-foreground)_45%,transparent)]" />
          </div>
          <div className="flex flex-col justify-center gap-5 p-5 sm:p-9 lg:p-12">
            <Eyebrow>Founder and author credentials</Eyebrow>
            <h2 id="founder-heading" className={cn(SECTION_TITLE, 'max-w-[16ch]')}>
              Founded and authored by Aditya Gangwani
            </h2>
            <p className="max-w-[52ch] text-[1.125rem] leading-relaxed text-foreground/85 text-pretty">
              Prodily was founded and authored by{' '}
              <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={cn(LINK_TEXT, 'text-foreground decoration-foreground/40')}>
                Aditya Gangwani
              </a>
              . Aditya is a product practitioner who created Prodily to bridge the gap between abstract PM concepts and actual job-ready
              execution.
            </p>
            <p className="max-w-[52ch] text-[1rem] leading-relaxed text-ink-muted text-pretty">
              Every lesson, rubric, and case study across the 90-lesson curriculum reflects firsthand experience shipping products,
              conducting user research, prioritizing roadmaps, and evaluating business tradeoffs. You can explore his background, writing,
              and work on his{' '}
              <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={LINK_TEXT}>
                personal website
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Editorial process */}
      <section aria-labelledby="process-heading" className={BLOCK}>
        <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-4">
          <h2 id="process-heading" className={SECTION_TITLE}>
            Our editorial process
          </h2>
          <p className={cn(SECTION_LEAD, 'max-w-[34ch]')}>We hold our curriculum to strict standards of practical utility, accuracy, and clarity.</p>
        </div>
        <ol className="mt-10 grid gap-x-10 gap-y-9 md:grid-cols-3">
          {PROCESS.map((step, index) => (
            <li key={step.title}>
              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-[0.875rem] font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <span className="h-0.5 flex-1 rounded-full bg-border max-md:hidden" />
              </div>
              <h3 className={cn(CARD_TITLE, 'mt-5 text-[1.375rem]')}>{step.title}</h3>
              <p className="mt-2 max-w-[40ch] text-[1rem] leading-relaxed text-ink-muted text-pretty">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <CtaCard
        title="Built by Aditya Gangwani"
        text="Prodily is an independent effort to make serious product management education more accessible and more practical."
      >
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href={BRAND.social.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={BUTTON_ACCENT}>
          Support on Buy Me a Coffee
        </Link>
      </CtaCard>
    </div>
  )
}
