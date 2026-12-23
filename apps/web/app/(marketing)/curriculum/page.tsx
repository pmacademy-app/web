import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'
import { CapstoneDoc } from '@/components/marketing/site/capstone-doc'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { OpenHashModule } from '@/components/marketing/site/open-hash-module'
import { CtaCard, Eyebrow, LandscapeHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CARD_TITLE,
  EYEBROW,
  SHADOW_PAPER,
  skillAccent,
} from '@/components/marketing/styles'
import { HOME_CAPSTONES } from '@/config/marketing'
import { SignupLink } from '@/hooks/use-session-cta'
import { BRAND } from '@/lib/brand'
import { MODULE_META_LIST, formatModuleHours } from '@/lib/curriculum/module-meta'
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
  // Global lesson number (URL order) keyed by slug, so grouping by module keeps 1 to 90.
  const globalOrderBySlug = new Map(allLessons.map((lesson, idx) => [lesson.slug, idx + 1]))

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(courseSchema) }}
      />

      <LandscapeHeader
        landscape="hero"
        position="object-[60%_12%]"
        title="Learn Product Management from first principles to applied practice"
        lead="You don't need prior PM experience. Start with the foundations, build your product thinking, and work toward real product deliverables."
      >
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/lessons/lesson-001" className={BUTTON_ACCENT}>
          Read lesson 1
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </LandscapeHeader>

      {/* Module index, overlapping the landscape */}
      <nav aria-label="Modules" className="relative z-10 mx-auto -mt-7 max-w-[1424px] px-2 sm:-mt-10 sm:px-3">
        <div className="rounded-[1.75rem] bg-surface-muted p-3 sm:rounded-[2.5rem] sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-2 pb-5 pt-2 sm:pt-0">
            <h2 className="font-display text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground">Nine modules, in order</h2>
            <p className="text-[0.9375rem] text-ink-muted">90 lessons, 9 capstones. Each module ends in one.</p>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-9">
            {MODULE_META_LIST.map((module) => (
              <li key={module.slug} className="max-sm:last:col-span-2">
                <a
                  href={`#module-${module.slug}`}
                  className="flex h-full flex-col rounded-[1.25rem] bg-surface p-3.5 transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Model name={moduleModel(module.number)} size={52} />
                  <span className="mt-3 text-body-sm text-ink-muted">Module {module.number}</span>
                  <span className="mt-0.5 text-[0.9375rem] font-bold leading-snug text-foreground text-balance">{module.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      {/* Nine modules with all 90 lesson links, grouped by each lesson's own module.
          Native <details>, so every link is in the HTML; OpenHashModule opens the linked one. */}
      <OpenHashModule />
      <div className="mx-auto grid max-w-[1424px] gap-2.5 px-2 pt-11 sm:px-3 sm:pt-[4.5rem]">
        {MODULE_META_LIST.map((module) => {
          const moduleLessons = allLessons.filter((lesson) => lesson.module === module.slug)
          const capstone = HOME_CAPSTONES[module.number - 1]

          return (
            <section
              key={module.slug}
              id={`module-${module.slug}`}
              aria-labelledby={`heading-module-${module.number}`}
              style={skillAccent(capstone.skill)}
              className="bg-tint scroll-mt-28 rounded-[1.75rem] sm:rounded-[2.5rem]"
            >
              <details open={module.number === 1} className="group/module">
                <summary className="flex cursor-pointer list-none items-center gap-4 rounded-[1.75rem] p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:gap-6 sm:rounded-[2.5rem] sm:p-6 lg:px-8 [&::-webkit-details-marker]:hidden">
                  <Model name={moduleModel(module.number)} size={72} className="max-sm:!size-14" />
                  <span className="min-w-0 flex-1">
                    <span className="text-tint block text-body-sm font-semibold">Module {module.number}</span>
                    <h2
                      id={`heading-module-${module.number}`}
                      className="font-display text-[1.25rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground text-balance sm:text-[1.75rem]"
                    >
                      {module.title}
                    </h2>
                    <span className="mt-1 block text-body-sm text-ink-muted lg:hidden">
                      {module.lessonCount} lessons, {formatModuleHours(module.estimatedMinutes)}
                    </span>
                  </span>
                  <span className="hidden w-[21rem] shrink-0 text-[0.9375rem] leading-snug text-ink-muted lg:block">
                    {module.lessonCount} lessons, {formatModuleHours(module.estimatedMinutes)}
                    <span className="mt-1 block text-foreground">You write: {capstone.title}</span>
                  </span>
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[0.875rem] bg-surface text-foreground sm:size-12">
                    <Plus size={20} className="transition-transform duration-200 ease-out-quint group-open/module:rotate-45 motion-reduce:transition-none" />
                  </span>
                </summary>

                <div className="grid gap-3 p-2 pt-0 sm:p-4 sm:pt-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
                  <div className="grid content-start gap-3">
                    <div className="bg-tint-strong grid place-items-center rounded-[1.5rem] p-6 sm:rounded-[2rem] sm:p-10">
                      <CapstoneDoc n={module.number} className={SHADOW_PAPER} />
                    </div>
                    <div className="rounded-[1.5rem] bg-surface p-5 sm:rounded-[2rem] sm:p-7">
                      <p className={EYEBROW}>Ends in a capstone</p>
                      <h3 className={cn(CARD_TITLE, 'mt-2 text-[1.375rem] font-extrabold leading-tight')}>{capstone.title}</h3>
                      <p className="mt-2 text-[0.9375rem] text-ink-muted">You write it, and you keep it in your portfolio.</p>
                    </div>
                  </div>

                  <div className="min-w-0 px-2 pt-3 sm:px-0 lg:pr-4">
                    <Eyebrow>{module.skillLabels.join(', ')}</Eyebrow>
                    <p className="mt-4 max-w-[62ch] text-body-lg leading-relaxed text-foreground text-pretty">{module.description}</p>
                    <p className="mt-2 max-w-[62ch] text-body leading-relaxed text-ink-muted text-pretty">Learning outcome: {module.outcome}</p>

                    <h3 className="sr-only">Module {module.number} lessons</h3>
                    <ol className="-mx-2 mt-6 divide-y divide-border overflow-hidden rounded-[1.5rem] bg-surface sm:mx-0">
                      {moduleLessons.map((lesson) => (
                        <li key={lesson.id || lesson.slug}>
                          <Link
                            href={`/lessons/${lesson.slug}`}
                            prefetch={false}
                            className="group flex min-h-[3.5rem] items-center gap-4 px-4 py-2.5 transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus sm:px-6"
                          >
                            <span className="w-6 shrink-0 text-body-sm font-semibold tabular-nums text-ink-muted">
                              {globalOrderBySlug.get(lesson.slug) ?? lesson.order}
                            </span>
                            <span className="min-w-0 flex-1 text-body font-semibold leading-snug text-foreground">{lesson.title}</span>
                            <span className="shrink-0 text-body-sm tabular-nums text-ink-muted">{lesson.estimatedReadingTime || 20} min</span>
                            <ArrowRight size={16} aria-hidden="true" className={cn(ARROW_NUDGE, 'shrink-0 text-foreground max-sm:hidden')} />
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </details>
            </section>
          )
        })}
      </div>

      <CtaCard
        title="Ready to start building?"
        text="Work through the curriculum at your own pace and build your portfolio as you go."
      >
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/faq" className={BUTTON_ACCENT}>
          Read the FAQ
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </>
  )
}
