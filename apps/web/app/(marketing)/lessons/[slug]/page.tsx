import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCompiledLesson, fetchCurriculumData, resolveSlugToId } from '@/lib/lesson-loader'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { CtaCard, Eyebrow, PageHeader } from '@/components/marketing/site/page-parts'
import {
  ARROW_NUDGE,
  BUTTON_ACCENT,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_TITLE,
  EYEBROW,
  LINK_TEXT,
  SECTION_TITLE,
  SHADOW_PAPER,
  skillAccent,
} from '@/components/marketing/styles'
import { HOME_CAPSTONES } from '@/config/marketing'
import { SignupLink } from '@/hooks/use-session-cta'
import { BlockTreeServerRenderer } from '@/renderer/block-tree-server'
import { BRAND } from '@/lib/brand'
import { getModuleTitle } from '@/lib/curriculum/module-meta'
import { getLessonPosition } from '@/lib/curriculum/lesson-position'
import { getLessonSchema, getBreadcrumbSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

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
    // Every lesson opens with its own title as a heading; the page header already shows it.
    .filter((b, i) => !(i === 0 && b.type === 'heading'))

  const publicReferenceBlocks = lesson.blocks
    .filter((b) => ['glossary', 'cheatSheet', 'interviewPerspective'].includes(b.type))
    .filter((b) => !previewBlocks.some((p) => p.blockId === b.blockId))

  const prereqLessons = (lesson.prerequisites || [])
    .map((prereqId) => curriculum?.lessons.find((l) => l.id === prereqId))
    .filter((l): l is NonNullable<typeof l> => Boolean(l))

  const buildsTowardLessons = (curriculum?.lessons || [])
    .filter((l) => l.prerequisites?.includes(lesson.id))

  const moduleLessons = (curriculum?.lessons ?? []).filter((l) => l.module === lesson.module)
  const capstone = HOME_CAPSTONES[position.moduleNumber - 1] ?? HOME_CAPSTONES[0]

  return (
    <article style={skillAccent(capstone.skill)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(lessonSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />

      <PageHeader
        model={moduleModel(position.moduleNumber)}
        eyebrow={`Lesson ${position.lessonNumber} of ${lesson.totalInModule}, ${lesson.estimatedReadingTime} min read`}
        title={lesson.title}
        above={
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-x-2 text-body-sm text-ink-muted [&_a]:inline-flex [&_a]:min-h-9 [&_li]:flex [&_li]:min-h-9 [&_li]:items-center max-sm:[&_li:first-child]:hidden max-sm:[&_li:nth-child(2)]:before:hidden [&_a]:items-center [&_a]:rounded-sm [&_a]:text-primary-text [&_a]:underline-offset-4 [&_a:focus-visible]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-focus [&_a:hover]:underline [&_li+li]:before:mr-2 [&_li+li]:before:text-ink-muted [&_li+li]:before:content-['/']">
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/curriculum">Curriculum</Link>
              </li>
              <li>
                <Link href={`/curriculum#module-${lesson.module}`}>{moduleTitle}</Link>
              </li>
              <li aria-current="page">{position.label}</li>
            </ol>
          </nav>
        }
      >
        <p className="text-[0.9375rem] text-ink-muted">
          Written by{' '}
          <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={LINK_TEXT}>
            Aditya Gangwani
          </a>
          . Updated {formattedDate}
        </p>
      </PageHeader>

      <div className="mx-auto grid max-w-[1200px] gap-x-[4.5rem] gap-y-12 px-5 pt-12 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_21rem] lg:px-6">
        <div className="min-w-0">
          {lesson.inShort && (
            <aside aria-label="In short" className="mb-10">
              <h2 className={cn(EYEBROW, 'text-tint')}>In short</h2>
              <p className="mt-3 font-display text-[1.25rem] font-bold leading-[1.45] tracking-[-0.02em] text-foreground text-pretty sm:text-[1.5rem]">
                {lesson.inShort}
              </p>
            </aside>
          )}

          {/* Lesson preview, rendered on the server. The last lines fade into the card below. */}
          <div className="site-lesson [mask-image:linear-gradient(to_top,transparent,black_7rem)]">
            <BlockTreeServerRenderer blocks={previewBlocks} lessonId={lesson.id} />
          </div>

          <section
            aria-labelledby="lesson-quiz-heading"
            className="bg-tint mt-6 grid gap-6 rounded-[1.75rem] p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:rounded-[2.5rem] sm:p-10"
          >
            <div>
              <Eyebrow>Practice quiz</Eyebrow>
              <h2 id="lesson-quiz-heading" className={cn(SECTION_TITLE, 'mt-4 text-[1.75rem] leading-[1.08] sm:text-[2.25rem]')}>
                Ready to test your product judgment?
              </h2>
              <p className="mt-3 max-w-[46ch] text-body leading-relaxed text-foreground/80">
                Finish the lesson, take the quiz for {position.label} and see your skill radar grow.
              </p>
              <Link href={signupHref} className={cn(BUTTON_PRIMARY, 'mt-6')}>
                <span>Start {position.label} free</span>
                <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
              </Link>
            </div>
            <Model name="model-cards" size={176} className={cn('max-sm:hidden', SHADOW_PAPER)} />
          </section>

          {publicReferenceBlocks.length > 0 && (
            <section aria-label="Reference material" className="site-lesson pt-10">
              <BlockTreeServerRenderer blocks={publicReferenceBlocks} lessonId={lesson.id} />
            </section>
          )}

          <section aria-label="Prerequisites and progression" className="mt-10 grid gap-3 sm:grid-cols-2">
            <LessonLinks title="Before this" lessons={prereqLessons} empty="None (foundational lesson)" />
            <LessonLinks title="Builds toward" lessons={buildsTowardLessons} empty="Advanced synthesis" />
          </section>

          <nav aria-label="Lessons" className="mt-3 grid gap-3">
            {nextLesson ? (
              <Link
                href={`/lessons/${nextLesson.slug}`}
                className="group flex items-center gap-5 rounded-[1.75rem] bg-surface-muted p-4 transition-colors duration-200 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:rounded-[2.5rem] sm:p-5"
              >
                <Model name="model-lesson" size={88} className="max-sm:!size-16" />
                <span className="min-w-0 flex-1">
                  <span className="block text-body-sm text-ink-muted">Next lesson</span>
                  <span className={cn(CARD_TITLE, 'mt-0.5 block text-[1.25rem] font-extrabold leading-tight sm:text-[1.625rem]')}>
                    {nextLesson.title}
                  </span>
                </span>
                <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-[0.875rem] bg-surface text-foreground">
                  <ArrowRight size={19} className={ARROW_NUDGE} />
                </span>
              </Link>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              {prevLesson ? (
                <Link href={`/lessons/${prevLesson.slug}`} className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center gap-2')}>
                  <ArrowLeft size={16} aria-hidden="true" />
                  Previous lesson
                </Link>
              ) : null}
              <Link href="/curriculum" className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center')}>
                View full curriculum
              </Link>
            </div>
          </nav>
        </div>

        {/* The module, lesson by lesson */}
        <aside aria-label={`Lessons in module ${position.moduleNumber}`} className="self-start rounded-[1.75rem] bg-surface-muted p-6 sm:rounded-[2.25rem] sm:p-7 lg:sticky lg:top-[calc(var(--launch-banner-h,0px)+7rem)]">
          <p className="text-body-sm text-ink-muted">Module {position.moduleNumber}</p>
          <p className="mt-0.5 font-display text-[1.25rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">{moduleTitle}</p>
          <ol className="mt-4">
            {moduleLessons.map((item) => {
              const current = item.id === lesson.id
              return (
                <li
                  key={item.id}
                  className="relative before:absolute before:left-[0.5625rem] before:top-0 before:h-full before:w-px before:bg-border-strong first:before:top-1/2 last:before:h-1/2"
                >
                  <Link
                    href={`/lessons/${item.slug}`}
                    prefetch={false}
                    aria-current={current ? 'page' : undefined}
                    className="relative flex min-h-11 items-center gap-4 rounded-lg text-[0.9375rem] leading-snug text-ink-muted transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current=page]:font-bold aria-[current=page]:text-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-[1.1875rem] shrink-0 rounded-full border-2', current ? 'border-[var(--skill)] bg-[var(--skill)]' : 'border-border-strong bg-surface')}
                    />
                    {item.title}
                  </Link>
                </li>
              )
            })}
          </ol>
          <p className="mt-4 border-t border-border pt-4 text-[0.9375rem] leading-relaxed text-ink-muted">
            Ends in a capstone: <span className="font-semibold text-foreground">{capstone.title}</span>
          </p>
        </aside>
      </div>

      <CtaCard title="Keep your place on the path" text="Create a free account to save progress, take quizzes and write the capstone.">
        <SignupLink className={BUTTON_SECONDARY}>
          Start learning free
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </SignupLink>
        <Link href="/curriculum" className={BUTTON_ACCENT}>
          See the curriculum
          <ArrowRight size={17} aria-hidden="true" className={ARROW_NUDGE} />
        </Link>
      </CtaCard>
    </article>
  )
}

function LessonLinks({ title, lessons, empty }: { title: string; lessons: { id: string; slug: string; title: string }[]; empty: string }) {
  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-5 sm:p-7">
      <h2 className="font-display text-[1.125rem] font-extrabold tracking-[-0.02em] text-foreground">{title}</h2>
      {lessons.length > 0 ? (
        <ul className="mt-2">
          {lessons.map((item) => (
            <li key={item.id}>
              <Link href={`/lessons/${item.slug}`} className={cn(LINK_TEXT, 'inline-flex min-h-11 items-center py-1.5 leading-snug')}>
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[0.9375rem] text-ink-muted">{empty}</p>
      )}
    </div>
  )
}
