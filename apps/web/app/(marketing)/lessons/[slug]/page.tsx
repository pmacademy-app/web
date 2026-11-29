import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCompiledLesson, fetchCurriculumData, resolveSlugToId } from '@/lib/lesson-loader'
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react'
import { BlockTreeServerRenderer } from '@/renderer/block-tree-server'
import { BRAND } from '@/lib/brand'
import { getModuleTitle } from '@/lib/curriculum/module-meta'
import { getLessonPosition } from '@/lib/curriculum/lesson-position'
import { getLessonSchema, getBreadcrumbSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { appHref } from '@/lib/hosts'

export const revalidate = 3600

interface PageProps {
  params: Promise<{ slug: string }>
}

async function getLessonBySlug(slug: string) {
  const lessonId = await resolveSlugToId(slug)
  if (!lessonId) return null
  return await fetchCompiledLesson(lessonId)
}

export async function generateStaticParams() {
  const curriculum = await fetchCurriculumData()
  if (!curriculum) return []
  return curriculum.lessons.map((lesson) => ({
    slug: lesson.slug,
  }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const lesson = await getLessonBySlug(slug)
  if (!lesson) return { title: 'Lesson Not Found' }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const canonicalUrl = `${siteUrl}/lessons/${slug}`
  const pageTitle = lesson.seoTitle || lesson.title
  const description = lesson.seoDescription || `Read ${lesson.title} on ${BRAND.product}. (Module: ${getModuleTitle(lesson.module)}).`

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${pageTitle} | ${BRAND.fullName}`,
      description: lesson.seoDescription || `Free Product Management lesson: ${lesson.title}`,
      url: canonicalUrl,
      type: 'article',
      images: [{
        url: `${siteUrl}${BRAND.assets.ogImage}`,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: lesson.title,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description,
      images: [`${siteUrl}${BRAND.assets.ogImage}`],
    },
  }
}

export default async function PublicLessonPage({ params }: PageProps) {
  const { slug } = await params

  const [lesson, curriculum] = await Promise.all([
    getLessonBySlug(slug),
    fetchCurriculumData(),
  ])

  if (!lesson) {
    notFound()
  }

  const globalIdx = curriculum?.lessons.findIndex((l) => l.slug === slug || l.id === lesson.id) ?? -1
  const globalOrder = globalIdx >= 0 ? globalIdx + 1 : (parseInt(slug.replace(/^lesson-/, ''), 10) || lesson.order)
  // Learner-facing copy uses the module-local pair ("Module 5 · Lesson 7"); the global
  // number stays in the URL, metadata and the LearningResource schema only.
  const position = getLessonPosition(
    { id: lesson.id, module: lesson.module, order: lesson.order },
    curriculum,
  )

  const prevLesson = globalIdx > 0 ? curriculum?.lessons[globalIdx - 1] : null
  const nextLesson = globalIdx >= 0 && globalIdx < (curriculum?.lessons.length ?? 0) - 1 ? curriculum?.lessons[globalIdx + 1] : null

  const formattedDate = (() => {
    if (!lesson.updatedAt) return 'October 2026'
    const parsed = new Date(lesson.updatedAt)
    if (isNaN(parsed.getTime())) return lesson.updatedAt
    return parsed.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    })
  })()

  // Structured Data (LearningResource & BreadcrumbList)
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const moduleTitle = getModuleTitle(lesson.module)
  const lessonSchema = getLessonSchema(lesson, globalOrder, slug)

  const breadcrumbItems = [
    { name: 'Home', url: siteUrl },
    { name: 'Curriculum', url: `${siteUrl}/curriculum` },
    { name: moduleTitle, url: `${siteUrl}/curriculum#module-${lesson.module}` },
    { name: position.label, url: `${siteUrl}/lessons/${slug}` },
  ]
  const breadcrumbSchema = getBreadcrumbSchema(breadcrumbItems)

  // Signup carries the learner back to this exact lesson in the app (through the
  // one-screen onboarding). A locked lesson shows its own gate there.
  const appLessonPath = lessonPath(lesson.module, lesson.id)
  const signupHref = appHref(`/signup?next=${encodeURIComponent(appLessonPath)}`)

  // Slice first 8 theory-related blocks to construct a preview
  const previewBlocks = lesson.blocks
    .filter((b) => !['quiz', 'flashcardDeck', 'reflection', 'connections'].includes(b.type))
    .slice(0, 8)

  const publicReferenceBlocks = lesson.blocks
    .filter((b) => ['glossary', 'cheatSheet', 'interviewPerspective'].includes(b.type))
    .filter((b) => !previewBlocks.some((p) => p.blockId === b.blockId))

  const prereqLessons = (lesson.prerequisites || [])
    .map((prereqId) => curriculum?.lessons.find((l) => l.id === prereqId))
    .filter((l): l is NonNullable<typeof l> => Boolean(l))

  const buildsTowardLessons = (curriculum?.lessons || [])
    .filter((l) => l.prerequisites?.includes(lesson.id))

  return (
    <article className="container mx-auto px-4 pt-24 pb-16 lg:pt-28 lg:pb-20 max-w-4xl space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(lessonSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />

      <div className="space-y-4">
        {/* Visible Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
            <li>
              <Link href="/" className="hover:text-primary transition-colors">
                Home
              </Link>
            </li>
            <ChevronRight className="w-3.5 h-3.5 text-ink-muted/60" aria-hidden="true" />
            <li>
              <Link href="/curriculum" className="hover:text-primary transition-colors">
                Curriculum
              </Link>
            </li>
            <ChevronRight className="w-3.5 h-3.5 text-ink-muted/60" aria-hidden="true" />
            <li>
              <Link
                href={`/curriculum#module-${lesson.module}`}
                className="hover:text-primary transition-colors"
              >
                {moduleTitle}
              </Link>
            </li>
            <ChevronRight className="w-3.5 h-3.5 text-ink-muted/60" aria-hidden="true" />
            <li>
              <span className="font-semibold text-foreground" aria-current="page">
                {position.label}
              </span>
            </li>
          </ol>
        </nav>

        <Link
          href="/curriculum"
          className="inline-flex items-center gap-2 px-3 py-1.5 -ml-3 min-h-[36px] rounded-lg text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Curriculum</span>
        </Link>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-sm text-ink-muted">
          <span className="font-semibold text-primary">
            Module {position.moduleNumber}: {moduleTitle}
          </span>
          <span aria-hidden="true">•</span>
          <span>Lesson {position.lessonNumber}</span>
          <span aria-hidden="true">•</span>
          <span>{lesson.estimatedReadingTime} min read</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-bold font-serif text-foreground leading-tight">
          {lesson.title}
        </h1>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-sm text-ink-muted">
          <span>
            Written by{' '}
            <a
              href="https://adityagangwani.me"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:text-primary font-medium underline underline-offset-4 transition-colors"
            >
              Aditya Gangwani
            </a>
          </span>
          <span aria-hidden="true">•</span>
          <span>Updated {formattedDate}</span>
        </div>
      </div>

      {/* In short answer box */}
      {lesson.inShort && (
        <aside
          aria-label="In short"
          className="rounded-xl border border-primary/20 bg-primary/5 p-6 space-y-2 text-foreground"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
            In short
          </h2>
          <p className="text-base sm:text-lg leading-relaxed text-foreground/90 font-sans">
            {lesson.inShort}
          </p>
        </aside>
      )}

      {/* Theory preview blocks rendered via Server Component renderer */}
      <div className="prose max-w-none">
        <BlockTreeServerRenderer blocks={previewBlocks} lessonId={lesson.id} />
        <div className="h-24 bg-gradient-to-t from-background to-transparent pointer-events-none -mt-24 relative z-10" />
      </div>

      {/* Quiz Preview CTA */}
      <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm max-w-2xl mx-auto space-y-6">
        <h2 className="text-2xl font-bold font-serif text-foreground leading-tight">
          Ready to test your product judgment?
        </h2>
        <p className="text-ink-muted text-sm max-w-md mx-auto leading-relaxed">
          Take the interactive practice quiz for {position.label} and build your skill radar dashboard.
        </p>
        <div className="flex justify-center">
          <Link
            href={signupHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow hover:bg-primary/95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span>Start {position.label} free</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {publicReferenceBlocks.length > 0 && (
        <section aria-label="Reference material" className="prose max-w-none pt-4 space-y-6">
          <BlockTreeServerRenderer blocks={publicReferenceBlocks} lessonId={lesson.id} />
        </section>
      )}

      {/* Prerequisites & Builds Toward */}
      <section
        aria-label="Prerequisites and progression"
        className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-border/60"
      >
        <div className="rounded-xl border border-border bg-card/50 p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Before this
          </h2>
          {prereqLessons.length > 0 ? (
            <ul className="space-y-2">
              {prereqLessons.map((prereq) => (
                <li key={prereq.id}>
                  <Link
                    href={`/lessons/${prereq.slug}`}
                    className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1.5"
                  >
                    <span>{prereq.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">None (foundational lesson)</p>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card/50 p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Builds toward
          </h2>
          {buildsTowardLessons.length > 0 ? (
            <ul className="space-y-2">
              {buildsTowardLessons.map((target) => (
                <li key={target.id}>
                  <Link
                    href={`/lessons/${target.slug}`}
                    className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1.5"
                  >
                    <span>{target.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">Advanced synthesis</p>
          )}
        </div>
      </section>

      {/* Lesson Navigation Footer */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center pt-8 border-t border-border/60 text-xs">
        {prevLesson ? (
          <Link
            href={`/lessons/${prevLesson.slug}`}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card font-semibold text-foreground hover:bg-accent/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous Lesson</span>
          </Link>
        ) : (
          <div className="hidden sm:block" />
        )}
        <Link
          href="/curriculum"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-primary/20 bg-primary/5 text-primary font-bold hover:bg-primary/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          View Full Curriculum
        </Link>
        {nextLesson ? (
          <Link
            href={`/lessons/${nextLesson.slug}`}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card font-semibold text-foreground hover:bg-accent/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span>Next Lesson</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <div className="hidden sm:block" />
        )}
      </div>
    </article>
  )
}
