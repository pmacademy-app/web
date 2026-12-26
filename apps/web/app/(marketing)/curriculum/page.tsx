import type { Metadata } from 'next'
import Link from 'next/link'
import { Minus, Plus } from 'lucide-react'
import { OpenHashModule } from '@/components/marketing/site/open-hash-module'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE, CARD_TITLE, CONTAINER, SCROLL_OFFSET, SECTION_END, SHEET } from '@/components/marketing/styles'
import { HOME_CAPSTONES } from '@/config/marketing'
import { SignupLink } from '@/hooks/use-session-cta'
import { BRAND } from '@/lib/brand'
import { COURSE_TOTALS, COURSE_WORKLOAD_HOURS, MODULE_META_LIST, formatModuleHours } from '@/lib/curriculum/module-meta'
import { fetchCurriculumData } from '@/lib/lesson-loader'
import { getCourseSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { cn } from '@/lib/utils'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const revalidate = 3600

export const metadata: Metadata = {
  title: { absolute: 'Product Management Curriculum: 90 Lessons | Prodily' },
  description:
    "Explore Prodily's 90-lesson Product Management curriculum across nine structured modules, with applied capstones and portfolio-ready work.",
  alternates: {
    canonical: `${siteUrl}/curriculum`,
  },
  openGraph: {
    title: { absolute: 'Product Management Curriculum: 90 Lessons | Prodily' },
    description:
      "Explore Prodily's 90-lesson Product Management curriculum across nine structured modules, with applied capstones and portfolio-ready work.",
    url: `${siteUrl}/curriculum`,
    type: 'website',
    images: [
      {
        url: BRAND.assets.ogImage,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily Curriculum',
      },
    ],
  },
}

export default async function CurriculumPage() {
  const [curriculumData, courseSchema] = await Promise.all([
    fetchCurriculumData(),
    Promise.resolve(getCourseSchema()),
  ])

  const allLessons = curriculumData?.lessons ?? []
  const tally: [string | number, string][] = [
    [COURSE_TOTALS.modules, 'modules'],
    [COURSE_TOTALS.lessons, 'lessons'],
    [HOME_CAPSTONES.length, 'capstones'],
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(courseSchema) }}
      />

      <PageHead
        tone="sky"
        title="From first principles to applied practice"
        lead="You don’t need prior PM experience. Start with the foundations and work toward real product deliverables."
      />

      {/* Nine modules with all 90 lesson links, grouped by each lesson's own module.
          Native <details>, so every link is in the HTML; OpenHashModule opens the linked one. */}
      <OpenHashModule />
      <div className={cn(CONTAINER, SECTION_END, 'pt-12 md:pt-[4.5rem]')}>
        <p className="flex flex-wrap gap-x-6 gap-y-1 pb-7 text-ink-muted">
          {tally.map(([count, label]) => (
            <span key={label}>
              <b className="font-semibold text-foreground">{count}</b> {label}
            </span>
          ))}
          <span>
            about <b className="font-semibold text-foreground">{COURSE_WORKLOAD_HOURS}</b> hours, at your own pace
          </span>
        </p>

        {MODULE_META_LIST.map((module) => {
          const moduleLessons = allLessons.filter((lesson) => lesson.module === module.slug)
          const capstone = HOME_CAPSTONES[module.number - 1]
          const hours = `about ${formatModuleHours(module.estimatedMinutes)}`

          return (
            <section
              key={module.slug}
              id={`module-${module.slug}`}
              aria-labelledby={`heading-module-${module.number}`}
              className={cn(SCROLL_OFFSET, 'border-t border-border last:border-b has-[details[open]]:rounded-3xl has-[details[open]]:border-transparent has-[details[open]]:bg-surface-muted')}
            >
              {/* The numbered anchor llms.txt links to. */}
              <span id={`module-${module.number}`} />
              <details open={module.number === 1} className="group/module">
                <summary className="grid min-h-[5.75rem] cursor-pointer list-none grid-cols-[1.75rem_minmax(0,1fr)_1.5rem] items-center gap-x-4 rounded-3xl px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:grid-cols-[1.75rem_minmax(0,1fr)_12rem_7rem_1.5rem] md:gap-x-6 md:px-7 [&::-webkit-details-marker]:hidden">
                  <span className="font-semibold tabular-nums text-primary">
                    <span className="sr-only">Module </span>
                    {module.number}
                  </span>
                  <span className="min-w-0">
                    <h2
                      id={`heading-module-${module.number}`}
                      className="font-display text-[clamp(1.25rem,2vw,1.6875rem)] font-semibold leading-tight tracking-[-0.022em] text-foreground text-balance group-hover/module:text-primary"
                    >
                      {module.title}
                    </h2>
                    <span className="mt-1 block text-[0.9375rem] text-ink-muted md:hidden">
                      {capstone.deliverableType}, {hours}
                    </span>
                  </span>
                  <span className="hidden text-ink-muted md:block">{capstone.deliverableType}</span>
                  <span className="hidden text-ink-muted md:block">{hours}</span>
                  <span aria-hidden="true" className="text-primary">
                    <Plus size={20} className="group-open/module:hidden" />
                    <Minus size={20} className="hidden group-open/module:block" />
                  </span>
                </summary>

                <div className="grid items-start gap-8 px-4 pb-6 pt-1 md:pl-20 md:pr-7 md:pb-9 lg:grid-cols-[minmax(0,1fr)_18.75rem] lg:gap-12">
                  <div className="min-w-0">
                    <h3 className="sr-only">Module {module.number} lessons</h3>
                    <ol className="sm:columns-2 sm:gap-9">
                      {moduleLessons.map((lesson, i) => (
                        <li key={lesson.id || lesson.slug} className="break-inside-avoid">
                          <Link
                            href={`/lessons/${lesson.slug}`}
                            prefetch={false}
                            className="group flex min-h-11 items-center gap-3.5 rounded-sm py-1.5 text-[1rem] leading-snug text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                          >
                            <span className="w-5 shrink-0 tabular-nums text-ink-muted">{i + 1}</span>
                            <span className="min-w-0 underline-offset-4 group-hover:text-primary group-hover:underline">{lesson.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-6 max-w-[62ch] text-[0.9375rem] text-ink-muted">{module.description}</p>
                    <p className="mt-2 text-[0.9375rem] text-ink-muted">Learning outcome: {module.outcome}</p>
                  </div>
                  <div className={cn(SHEET, 'p-6 md:px-7')}>
                    <p className="text-[0.875rem] text-ink-muted">Capstone</p>
                    <h3 className={cn(CARD_TITLE, 'mt-1')}>{capstone.deliverableType}</h3>
                    <p className="mt-2 text-[1rem] text-ink-muted">{capstone.tagline}</p>
                  </div>
                </div>
              </details>
            </section>
          )
        })}
      </div>

      <CtaCard title="Start with the first lesson" text={`${COURSE_TOTALS.lessons} lessons and ${HOME_CAPSTONES.length} capstones, free.`}>
        <Link href="/lessons/lesson-001" className={BUTTON_WHITE}>
          Read lesson 1
        </Link>
        <SignupLink className={BUTTON_GLASS}>Create a free account</SignupLink>
      </CtaCard>
    </>
  )
}
