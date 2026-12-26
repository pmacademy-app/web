import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCompiledLesson, fetchCurriculumData, resolveSlugToId } from '@/lib/lesson-loader'
import { ArrowLeft } from 'lucide-react'
import { SectionNav } from '@/components/marketing/site/section-nav'
import { Breadcrumb } from '@/components/marketing/breadcrumb'
import {
  BUTTON_PRIMARY,
  CARD_TITLE,
  CONTAINER,
  LINK_TEXT,
  PAGE_TITLE,
  SCROLL_OFFSET,
  SECTION_END,
  TINT_PANEL,
  skillAccent,
} from '@/components/marketing/styles'
import { HOME_CAPSTONES } from '@/config/marketing'
import { BlockTreeServerRenderer } from '@/renderer/block-tree-server'
import { BRAND } from '@/lib/brand'
import { getModuleTitle } from '@/lib/curriculum/module-meta'
import { getLessonPosition } from '@/lib/curriculum/lesson-position'
import { getLessonSchema, getBreadcrumbSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { appHref } from '@/lib/hosts'
import { contentOgCardPath } from '@/lib/og/card-paths'
import { cn } from '@/lib/utils'

export const revalidate = 3600

/** Lessons anyone can read in full. The same three the academy route opens without sign-in. */
const SAMPLE_LESSON_IDS = ['les_zoyq8a', 'les_prrl23', 'les_0q4aih']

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
        url: `${siteUrl}${contentOgCardPath('lessons', slug)}`,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: lesson.title,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description,
      images: [`${siteUrl}${contentOgCardPath('lessons', slug)}`],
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

  // A sample lesson is shown whole; any other lesson shows its first 8 theory blocks.
  const isSample = SAMPLE_LESSON_IDS.includes(lesson.id)
  const previewBlocks = lesson.blocks
    .filter((b) => !['quiz', 'flashcardDeck', 'reflection', 'connections'].includes(b.type))
    .slice(0, isSample ? undefined : 8)
    // Every lesson opens with its own title as a heading; the page header already shows it.
    .filter((b, i) => !(i === 0 && b.type === 'heading'))
    // "None. This is the first lesson..." answers a prerequisites heading the compiler drops.
    .filter((b) => !(b.type === 'paragraph' && b.text?.startsWith('None.')))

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

  // Theory blocks only wrap their children, so they are unwrapped to give each heading
  // an id for the table of contents.
  const bodyBlocks = previewBlocks.flatMap((b) => (b.type === 'theory' && b.children?.length ? b.children : [b]))
  const toc = [
    ...(lesson.inShort ? [{ id: 'in-short', label: 'In short' }] : []),
    ...bodyBlocks
      .filter((b) => b.type === 'heading')
      .map((b) => ({ id: b.blockId, label: String(b.text ?? '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '') })),
    { id: 'quiz', label: 'Check yourself' },
  ]
  const tocLink =
    'flex min-h-11 items-center rounded-[0.625rem] px-3.5 py-2 text-[0.9375rem] leading-snug text-ink-muted hover:bg-surface-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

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

      <div className="px-5 pt-[6.5rem] md:px-10 md:pt-[8.25rem]">
        <div className="mx-auto max-w-[1200px]">
          <p className="pb-3 text-[0.875rem] text-ink-muted">
            Module {position.moduleNumber}, lesson {position.lessonNumber} of {lesson.totalInModule}
          </p>
          <div aria-hidden="true" className="h-[3px] bg-border">
            <div className="h-full bg-brand" style={{ width: `${(position.lessonNumber / lesson.totalInModule) * 100}%` }} />
          </div>
        </div>
      </div>

      <div className={cn(CONTAINER, SECTION_END, 'grid gap-x-[5.5rem] gap-y-14 pt-10 md:pt-16 lg:grid-cols-[13rem_minmax(0,46rem)]')}>
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Curriculum', href: '/curriculum' },
              { label: moduleTitle, href: `/curriculum#module-${lesson.module}` },
              { label: position.label },
            ]}
          />
          <h1 className={cn(PAGE_TITLE, 'mt-3 break-words text-[clamp(2.25rem,4.4vw,3.875rem)] leading-[1.06]')}>{lesson.title}</h1>
          <p className="mt-[1.125rem] text-ink-muted">
            Written by{' '}
            <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={LINK_TEXT}>
              Aditya Gangwani
            </a>
            . {lesson.estimatedReadingTime} min read, updated {formattedDate}.
          </p>

          {lesson.inShort && (
            <aside id="in-short" aria-label="In short" className={cn(TINT_PANEL, SCROLL_OFFSET, 'mt-10 px-6 py-6 md:px-8')}>
              <h2 className="mb-1.5 text-[0.875rem] font-semibold text-primary">In short</h2>
              <p className="text-[1.125rem] text-foreground text-pretty">{lesson.inShort}</p>
            </aside>
          )}

          {/* Rendered on the server. A preview's last lines fade into the card below. */}
          <div className={cn('site-lesson mt-8', !isSample && '[mask-image:linear-gradient(to_top,transparent,black_7rem)]')}>
            {bodyBlocks.map((block) =>
              block.type === 'heading' ? (
                <div key={block.blockId} id={block.blockId} className={SCROLL_OFFSET}>
                  <BlockTreeServerRenderer blocks={[block]} lessonId={lesson.id} />
                </div>
              ) : (
                <BlockTreeServerRenderer key={block.blockId} blocks={[block]} lessonId={lesson.id} />
              ),
            )}
          </div>

          <section id="quiz" aria-labelledby="lesson-quiz-heading" className={cn(SCROLL_OFFSET, 'mt-10 rounded-3xl border border-border p-6 md:p-9')}>
            <p className="text-[0.875rem] text-ink-muted">Check yourself</p>
            <h2 id="lesson-quiz-heading" className={cn(CARD_TITLE, 'mt-1.5')}>
              Ready to test your product judgment?
            </h2>
            <p className="mt-3 max-w-[46ch] text-ink-body">
              {slug === 'lesson-001'
                ? 'A free account opens the quiz, saves your progress and takes you to the next lesson.'
                : 'A free account opens the quizzes and saves your progress. Lessons open in order within each module.'}
            </p>
            <Link href={signupHref} className={cn(BUTTON_PRIMARY, 'mt-6 max-w-full whitespace-normal text-center')}>
              Create a free account
            </Link>
          </section>

          {publicReferenceBlocks.length > 0 && (
            <section aria-label="Reference material" className="site-lesson pt-10">
              <BlockTreeServerRenderer blocks={publicReferenceBlocks} lessonId={lesson.id} />
            </section>
          )}

          <section aria-label="Prerequisites and progression" className="mt-10 grid gap-8 sm:grid-cols-2">
            <LessonLinks title="Before this" lessons={prereqLessons} empty="None (foundational lesson)" />
            <LessonLinks title="Builds toward" lessons={buildsTowardLessons} empty="Advanced synthesis" />
          </section>

          <nav aria-label="Lessons" className="mt-14 border-t border-border pt-7">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="min-w-0">
                {nextLesson ? (
                  <>
                    <p className="text-[0.875rem] text-ink-muted">Next lesson</p>
                    <Link
                      href={`/lessons/${nextLesson.slug}`}
                      className={cn(CARD_TITLE, 'inline-flex min-h-11 items-center rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus')}
                    >
                      {nextLesson.title}
                    </Link>
                  </>
                ) : null}
              </div>
              <Link href={signupHref} className={BUTTON_PRIMARY}>
                Create a free account
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6">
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

        {/* Table of contents and the module, lesson by lesson. After the article on phones. */}
        <div className="min-w-0 self-start lg:sticky lg:top-[calc(var(--launch-banner-h,0px)+1.5rem)] lg:col-start-1 lg:row-start-1 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
          <nav aria-label="In this lesson" className="hidden lg:block">
            <SectionNav items={toc} />
          </nav>
          <Link href="/curriculum" className={cn(tocLink, 'font-semibold text-primary lg:mt-4')}>
            All {curriculum?.lessons.length} lessons
          </Link>
          <details>
            <summary className={cn(tocLink, 'cursor-pointer')}>Lessons in module {position.moduleNumber}</summary>
            <ol aria-label={`Lessons in module ${position.moduleNumber}`}>
              {moduleLessons.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/lessons/${item.slug}`}
                    prefetch={false}
                    aria-current={item.id === lesson.id ? 'page' : undefined}
                    className={cn(tocLink, 'aria-[current=page]:bg-surface-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground')}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ol>
          </details>
          <p className="mt-3 px-3.5 text-[0.875rem] text-ink-muted">
            Ends in a capstone: <span className="font-semibold text-foreground">{capstone.deliverableType}</span>
          </p>
        </div>
      </div>
    </article>
  )
}

function LessonLinks({ title, lessons, empty }: { title: string; lessons: { id: string; slug: string; title: string }[]; empty: string }) {
  return (
    <div className="border-t border-border pt-4">
      <h2 className="font-display text-[1.125rem] font-bold tracking-[-0.022em] text-foreground">{title}</h2>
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
