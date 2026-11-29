import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { MODULE_META_LIST, formatModuleHours } from '@/lib/curriculum/module-meta'
import { fetchCurriculumData } from '@/lib/lesson-loader'
import { getCourseSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { ArrowRight, BookOpen, Clock, Layers } from 'lucide-react'
import { CurriculumModuleIcon } from '@/components/curriculum/CurriculumModuleIcon'
import { appHref } from '@/lib/hosts'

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
    <div className="container mx-auto px-4 pt-24 pb-16 lg:pt-28 lg:pb-20 max-w-5xl space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(courseSchema) }}
      />

      {/* Header */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary px-3 py-1 rounded-md bg-primary/10 border border-primary/20">
          <Layers className="w-3.5 h-3.5" /> Complete Learning Path
        </span>
        <h1 className="text-3xl md:text-5xl font-bold font-serif text-foreground">
          Learn Product Management from first principles to applied practice.
        </h1>
        <p className="text-base md:text-lg text-ink-muted leading-relaxed">
          A structured 90-lesson curriculum across nine modules, designed to build product judgment step by step and turn learning into tangible work.
        </p>
        <p className="text-sm md:text-base text-ink-muted leading-relaxed pt-1">
          You don&apos;t need prior PM experience. Start with the foundations, build your product thinking, and progressively work toward real product deliverables.
        </p>
      </div>

      {/* 9 Modules List with All 90 Direct Lesson Links, grouped by each lesson's own module */}
      <div className="space-y-10">
        {MODULE_META_LIST.map((module) => {
          const moduleSlug = module.slug
          const moduleLessons = allLessons.filter((lesson) => lesson.module === moduleSlug)

          return (
            <section
              key={module.number}
              id={`module-${moduleSlug}`}
              aria-labelledby={`heading-module-${module.number}`}
              className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-xs transition-all hover:border-primary/40 scroll-mt-28"
            >
              {/* Module Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border">
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                    <CurriculumModuleIcon slugOrIcon={moduleSlug} className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider font-bold text-ink-muted">
                      Module {module.number}
                    </span>
                    <h2
                      id={`heading-module-${module.number}`}
                      className="text-2xl md:text-3xl font-bold font-serif text-foreground mt-0.5"
                    >
                      {module.title}
                    </h2>
                    <p className="text-sm text-ink-muted leading-relaxed mt-1.5 max-w-2xl">
                      {module.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs md:text-sm text-ink-muted font-medium">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    {formatModuleHours(module.estimatedMinutes)}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-mono">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    {module.lessonCount} Lessons
                  </span>
                </div>
              </div>

              {/* Module Metadata */}
              <div className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-ink-muted border-b border-border/50">
                <p className="font-medium text-foreground/90">
                  Learning Outcome:{' '}
                  <span className="font-normal text-ink-muted">{module.outcome}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {module.skillLabels.map((label) => (
                    <span
                      key={label}
                      className="inline-flex items-center rounded-md bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Lessons grid for this module */}
              <div className="pt-6 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                  Module Lessons
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {moduleLessons.map((lesson) => {
                    const globalOrder = globalOrderBySlug.get(lesson.slug) ?? lesson.order
                    return (
                      <Link
                        key={lesson.id || lesson.slug}
                        href={`/lessons/${lesson.slug}`}
                        className="p-3.5 rounded-xl border border-border/80 bg-background/60 hover:bg-muted/60 hover:border-primary/50 transition-all flex items-center justify-between group text-xs md:text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0 pr-2">
                          <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                            {globalOrder}
                          </span>
                          <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                            {lesson.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 text-xs text-ink-muted">
                          <span>{lesson.estimatedReadingTime || 20}m</span>
                          <ArrowRight className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </div>
            </section>
          )
        })}
      </div>

      {/* Bottom CTA Block */}
      <section className="rounded-2xl border border-border bg-card p-8 md:p-12 text-center space-y-6 shadow-xs max-w-3xl mx-auto">
        <div className="space-y-3">
          <h2 className="text-2xl md:text-3xl font-bold font-serif text-foreground">
            Ready to start building?
          </h2>
          <p className="text-sm md:text-base text-ink-muted leading-relaxed max-w-xl mx-auto">
            Work through the curriculum at your own pace and build your portfolio as you go.
          </p>
        </div>

        <div>
          <Link
            href={appHref('/signup')}
            className="inline-flex items-center gap-2 px-6 py-3.5 bg-primary text-white font-semibold text-sm rounded-lg shadow-xs hover:bg-primary/90 hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span>Start Learning Free</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
