/**
 * Homepage hero (server component): the headline on the cloud sky, then the product
 * window with its Lesson, Quiz, Capstone and Portfolio tabs.
 *
 * The lesson and quiz panes quote compiled Lesson 1, and the module list comes from the
 * compiled curriculum, so a visitor sees what the course contains. If either is missing,
 * the window closes up around it. `ProductWindow` is the only client code: it holds the
 * open tab and the quiz answer.
 *
 * ## The headline deliberately does not fade
 *
 * An element at `opacity: 0` is not eligible to be the Largest Contentful Paint, so the
 * headline and sub animate transform only (ENTER_OPAQUE). The sky is preloaded.
 */

import { FinalCtaLink } from '@/components/marketing/sections/final-cta-link'
import { CapstonePane, LessonPane, PortfolioPane } from '@/components/marketing/sections/hero-panes'
import { ProductWindow } from '@/components/marketing/sections/product-window'
import { SkyFrame } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE, DISPLAY_TITLE } from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { MODULE_META } from '@/lib/curriculum/module-meta'
import { fetchCompiledLesson, fetchCurriculumData } from '@/lib/lesson-loader'
import { cn } from '@/lib/utils'

/** Entry animation for LCP candidates. Transform only, so the text paints opaque. */
const ENTER_OPAQUE = 'animate-in slide-in-from-bottom-2 duration-700 ease-out-quint fill-mode-both motion-reduce:animate-none'

/**
 * The three ids are the ones `app/(app)/academy/[moduleSlug]/[lessonId]/page.tsx` marks as
 * public samples. Only these are linked from the module list in the window.
 */
const SAMPLE_LESSON_IDS = ['les_zoyq8a', 'les_prrl23', 'les_0q4aih'] as const

/** Inline markdown to plain text; dashes become commas so none reaches the page. */
function toPlainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

async function loadLessonOne() {
  const lesson = await fetchCompiledLesson(SAMPLE_LESSON_IDS[0])
  const question = lesson?.blocks.find((b) => b.type === 'quiz')?.questions?.[0]
  const card = lesson?.blocks.find((b) => b.type === 'flashcardDeck')?.cards?.[0]
  return {
    title: lesson?.title ?? 'What is Product Management?',
    minutes: lesson?.estimatedReadingTime,
    // The first sentence of the lesson's own short answer.
    summary: lesson?.inShort ? toPlainText(lesson.inShort.split(/(?<=\.)\s/)[0]) : null,
    // "(1) What problem...? (2) What should...?" on the lesson's first flashcard.
    questions: toPlainText(card?.back ?? '').match(/(?<=\(\d\) )[^?]+\?/g) ?? [],
    quiz: question
      ? {
          question: toPlainText(question.question),
          options: question.options.map(toPlainText),
          correct: question.correctAnswer,
          explanation: toPlainText(question.explanation ?? ''),
        }
      : null,
  }
}

async function loadModuleOne() {
  const curriculum = await fetchCurriculumData()
  if (!curriculum) return []

  return Promise.all(
    curriculum.lessons
      .filter((lesson) => lesson.module === 'foundations')
      .map(async (lesson) => {
        // Linked only when the sample itself compiled, so no row can lead to an empty page.
        const sample =
          (SAMPLE_LESSON_IDS as readonly string[]).includes(lesson.id) && (await fetchCompiledLesson(lesson.id))
        return { title: lesson.title, slug: sample ? lesson.slug : null }
      }),
  )
}

export async function HeroSection() {
  const [lesson, lessons] = await Promise.all([loadLessonOne(), loadModuleOne()])

  return (
    <div id="hero" data-home-section="hero">
      <link rel="preload" as="image" href="/marketing/site/sky-hero.webp" media="(min-width: 48rem)" fetchPriority="high" />
      <link rel="preload" as="image" href="/marketing/site/sky-tall.webp" media="(max-width: 47.99rem)" fetchPriority="high" />

      <SkyFrame head picture="hero" labelledBy="hero-heading" className="max-md:bg-sky-tall px-2 text-center md:px-4">
        <div className="px-1.5 pt-1 md:px-5 md:pt-5">
          <h1 id="hero-heading" className={cn(ENTER_OPAQUE, DISPLAY_TITLE, 'text-surface')}>
            <span className="block">Learn product management.</span>{' '}
            <span className="block max-md:mt-1.5">Write your first product document.</span>
          </h1>
          <p className={cn(ENTER_OPAQUE, 'mt-[1.375rem] text-[1.09375rem] leading-[1.55] mx-auto max-w-[34em] text-surface text-balance delay-100 md:text-[1.1875rem]')}>
            A free course for career switchers and students. Finish each module with real work, on a public page you can share.
          </p>
          <div className="mt-[1.875rem] flex flex-col justify-center gap-3 sm:flex-row">
            <TrackedLink
              href="/lessons/lesson-001"
              event="home_secondary_cta_click"
              args={{ location: 'hero', target: 'sample_lesson' }}
              className={BUTTON_WHITE}
            >
              Read lesson 1, no account needed
            </TrackedLink>
            <FinalCtaLink location="hero" label="Create a free account" className={BUTTON_GLASS} />
          </div>
          <p className="mt-[1.125rem] text-[0.875rem] text-surface">500+ people are learning with it</p>
        </div>

        <ProductWindow
          moduleTitle={MODULE_META.foundations.title}
          lessons={lessons}
          quiz={lesson.quiz}
          lesson={<LessonPane {...lesson} />}
          capstone={<CapstonePane />}
          portfolio={<PortfolioPane />}
        />
      </SkyFrame>
    </div>
  )
}
