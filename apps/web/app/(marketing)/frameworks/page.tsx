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
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: { absolute: 'Product Management Frameworks & Mental Models | Prodily' },
  description:
    'Ten well-known product management frameworks, each with a worked example and credit to its creator, plus the models used in the Prodily lessons.',
  alternates: {
    canonical: `${siteUrl}/frameworks`,
  },
  openGraph: {
    title: { absolute: 'Product Management Frameworks & Mental Models | Prodily' },
    description:
      'Ten well-known product management frameworks, each with a worked example and credit to its creator, plus the models used in the Prodily lessons.',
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
    description: 'Ten well-known product management frameworks, each with a worked example and credit to its creator, plus the models used in the Prodily lessons.',
    images: [BRAND.assets.ogImage],
  },
}

export default function FrameworksPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${siteUrl}/frameworks#termset`,
    name: 'Product Management Frameworks & Mental Models',
    description:
      'The mental models used in the Prodily lessons. The page also explains well-known industry frameworks, credited to the people who created them.',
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
          title: 'Product management frameworks',
          lead: 'What each one is for, when to use it and a worked example. Below them are the models used in the lessons.',
        }}
      />

      <CtaCard title="Use a framework on real work" text="Each module ends in a document you write yourself. The course is free.">
        <SignupLink className={BUTTON_WHITE}>Create a free account</SignupLink>
        <Link href="/curriculum" className={BUTTON_GLASS}>
          See all {COURSE_TOTALS.lessons} lessons
        </Link>
      </CtaCard>
    </div>
  )
}
