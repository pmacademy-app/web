import type { Metadata } from 'next'
import Link from 'next/link'

import { LearnerRow } from '@/components/marketing/learner-row'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_SECONDARY, BUTTON_WHITE, CONTAINER, HAIRLINE_ROWS } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { appHref } from '@/lib/hosts'
import { getDirectoryLearners, type DirectoryLearner } from '@/lib/portfolio/learner-directory'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
const title = 'Prodily Learners and Their Portfolios | Prodily'
const description = 'Product management learners on Prodily with a public portfolio, ranked by level, badges and lessons finished.'

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${siteUrl}/learners` },
  openGraph: {
    title: { absolute: title },
    description,
    url: `${siteUrl}/learners`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily learners',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: { absolute: title },
    description,
    images: [BRAND.assets.ogImage],
  },
}

export const revalidate = 3600

const FIRST_SHOWN = 10

function Rows({ learners, offset = 0 }: { learners: DirectoryLearner[]; offset?: number }) {
  return (
    <ol start={offset + 1} className={HAIRLINE_ROWS}>
      {learners.map((learner, index) => (
        <LearnerRow key={learner.username} learner={learner} rank={offset + index + 1} />
      ))}
    </ol>
  )
}

export default async function LearnersPage() {
  const learners = await getDirectoryLearners()

  return (
    <div>
      <PageHead
        title="Learners"
        lead="Learners who share a public portfolio, ranked by level, then badges, then lessons finished. Open a name to see the portfolio."
      />

      <section aria-label="Learner list" className={cn(CONTAINER, 'pt-10')}>
        {learners.length > 0 ? (
          <>
            <Rows learners={learners.slice(0, FIRST_SHOWN)} />
            {learners.length > FIRST_SHOWN && (
              // The rest opens without JavaScript and keeps every portfolio link in the page.
              <details className="group/rest">
                <summary
                  className={cn(BUTTON_SECONDARY, 'my-8 max-sm:flex [&::-webkit-details-marker]:hidden')}
                >
                  <span className="group-open/rest:hidden">View all {learners.length} learners</span>
                  <span className="hidden group-open/rest:inline">Show the first {FIRST_SHOWN} only</span>
                </summary>
                <Rows learners={learners.slice(FIRST_SHOWN)} offset={FIRST_SHOWN} />
              </details>
            )}
          </>
        ) : (
          <p className="py-10 text-[1.0625rem] text-ink-body">No learners are listed yet.</p>
        )}
      </section>

      <CtaCard
        title="Add your name to the list"
        text="Finish a lesson, choose a username, then switch on “Show me on the learners page” in Settings."
      >
        <Link href="/lessons/lesson-001" className={BUTTON_WHITE}>
          Start with Lesson 1
        </Link>
        <Link href={appHref('/settings?tab=portfolio')} className={BUTTON_GLASS}>
          Open Settings
        </Link>
      </CtaCard>
    </div>
  )
}
