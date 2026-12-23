import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaCard } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  LINK_TEXT,
  SECTION_GAP,
  SECTION_LEAD,
  SECTION_TITLE,
} from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { BRAND } from '@/lib/brand'
import { FRAMEWORKS } from '@/lib/frameworks'
import { FrameworksExplorer } from '@/components/marketing/frameworks-explorer'
import { ArrowRight } from 'lucide-react'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { SignupLink } from '@/hooks/use-session-cta'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: { absolute: 'Product Management Frameworks & Mental Models | Prodily' },
  description:
    'Explore practical product management mental models for discovery, prioritization, strategy, execution, leadership, and product decision-making.',
  alternates: {
    canonical: `${siteUrl}/frameworks`,
  },
  openGraph: {
    title: { absolute: 'Product Management Frameworks & Mental Models | Prodily' },
    description:
      'Explore practical product management mental models for discovery, prioritization, strategy, execution, leadership, and product decision-making.',
    url: `${siteUrl}/frameworks`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily Frameworks',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: { absolute: 'Product Management Frameworks & Mental Models | Prodily' },
    description: 'Explore practical product management mental models for decision-making.',
    images: [BRAND.assets.ogImage],
  },
}

/**
 * Sources for the well-known frameworks the lessons build on. Prodily teaches and adapts these;
 * it did not invent them, so the page credits them instead of presenting them as its own.
 */
const FRAMEWORK_SOURCES: { idea: string; credit: string; slug?: string }[] = [
  { idea: 'Desirability, feasibility and viability', credit: 'IDEO (design thinking)', slug: 'desirability-feasibility-viability' },
  { idea: 'Continuous discovery and opportunity solution trees', credit: 'Teresa Torres, Continuous Discovery Habits', slug: 'opportunity-solution-tree' },
  { idea: 'RICE prioritization (Reach, Impact, Confidence, Effort)', credit: 'Sean McBride at Intercom', slug: 'rice' },
  { idea: 'MoSCoW prioritization', credit: 'Dai Clegg, later adopted by DSDM', slug: 'moscow' },
  { idea: 'North Star Metric', credit: 'Popularized by Sean Ellis and the Amplitude North Star Framework', slug: 'north-star-metric' },
]

export default function FrameworksPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${siteUrl}/frameworks#termset`,
    name: 'Product Management Frameworks & Mental Models taught in Prodily',
    description:
      'Product management frameworks and mental models taught in the Prodily 90-lesson curriculum. Well-known industry frameworks are credited to their original authors.',
    url: `${siteUrl}/frameworks`,
    hasDefinedTerm: FRAMEWORKS.map((fw) => ({
      '@type': 'DefinedTerm',
      name: fw.name,
      description: fw.definition,
      url: `${siteUrl}/lessons/${fw.lessonSlug}`,
      inDefinedTermSet: `${siteUrl}/frameworks#termset`,
    })),
  }

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <FrameworksExplorer
        frameworks={FRAMEWORKS}
        header={{
          eyebrow: `${FRAMEWORKS.length} frameworks, from the lessons`,
          title: 'The frameworks you use to think through product decisions',
          lead: "Prodily's curriculum introduces reusable mental models for framing problems, making decisions, prioritizing opportunities, understanding trade-offs, and communicating product thinking.",
        }}
      />

      {/* Credits for the established frameworks the lessons build on. */}
      <section aria-labelledby="framework-sources-heading" className={cn(SECTION_GAP, 'mx-auto w-full max-w-[1200px] px-5 lg:px-6')}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <div>
            <h2 id="framework-sources-heading" className={cn(SECTION_TITLE, 'max-w-[12ch]')}>
              Where these ideas come from
            </h2>
            <p className={cn(SECTION_LEAD, 'mt-4 max-w-[38ch]')}>
              Several of these models adapt established work from across the product community. We teach and apply them; we did
              not invent them.
            </p>
            <p className="mt-4 text-[0.9375rem] text-ink-muted">
              Want to look up a specific term or metric? See the{' '}
              <Link href="/glossary" className={LINK_TEXT}>
                full A to Z glossary
              </Link>
              .
            </p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {FRAMEWORK_SOURCES.map((source) => (
              <li key={source.idea} className="grid gap-1 py-4 sm:grid-cols-2 sm:gap-8">
                {source.slug ? (
                  <Link href={`/frameworks/${source.slug}`} className={cn(LINK_TEXT, 'self-start no-underline')}>
                    {source.idea}
                  </Link>
                ) : (
                  <span className="font-semibold text-primary">{source.idea}</span>
                )}
                <span className="text-[0.9375rem] text-ink-muted">{source.credit}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaCard title="Build the thinking behind the frameworks" text="Explore the full curriculum and put these mental models into practice.">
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
