import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaCard } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { FRAMEWORKS } from '@/lib/frameworks'
import { FRAMEWORK_DETAILS } from '@/config/frameworks'
import { FrameworksExplorer } from '@/components/marketing/frameworks-explorer'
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
        details={FRAMEWORK_DETAILS}
        header={{
          title: 'The frameworks you use to think through product decisions',
          lead: 'Tools for reasoning through a product problem, each with a worked example and credit to the people who created it.',
        }}
      />

      <CtaCard title="Build the thinking behind the frameworks" text="Explore the full curriculum and put these mental models into practice.">
        <SignupLink className={BUTTON_WHITE}>Start learning free</SignupLink>
        <Link href="/curriculum" className={BUTTON_GLASS}>
          Explore the curriculum
        </Link>
      </CtaCard>
    </div>
  )
}
