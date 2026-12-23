import { ArrowRight } from 'lucide-react'

import { ARROW_NUDGE, CARD_TITLE, CELL, LINK_QUIET, THUMB, skillAccent } from '@/components/marketing/styles'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { fetchCompiledLesson, fetchCurriculumData } from '@/lib/lesson-loader'
import { cn } from '@/lib/utils'

/**
 * Sample lessons: three real lessons, readable without an account (server component).
 *
 * One cell of the learning-loop grid, marked as its own homepage section so the view
 * event keeps firing. Titles and reading times are read from the compiled content.
 *
 * The three ids are the ones `app/(app)/academy/[moduleSlug]/[lessonId]/page.tsx` marks as
 * public samples and the only three the app allows search engines to index. Using any
 * other lesson here would surface a page that is deliberately `noindex`.
 */
const SAMPLE_LESSON_IDS = ['les_zoyq8a', 'les_prrl23', 'les_0q4aih'] as const

interface SampleLesson {
  id: string
  slug: string
  title: string
  minutes: number
}

async function loadSamples(): Promise<SampleLesson[]> {
  const curriculum = await fetchCurriculumData()
  if (!curriculum) return []

  const samples = await Promise.all(
    SAMPLE_LESSON_IDS.map(async (id): Promise<SampleLesson | null> => {
      const entry = curriculum.lessons.find((l) => l.id === id)
      // Listed only when the lesson itself compiled, so no row can lead to an empty page.
      if (!entry || !(await fetchCompiledLesson(id))) return null
      return { id, slug: entry.slug, title: entry.title, minutes: entry.estimatedReadingTime }
    }),
  )

  return samples.filter((s): s is SampleLesson => s !== null)
}

export async function SampleLessonCell() {
  const samples = await loadSamples()

  // Without real lessons to show there is no cell, rather than an empty shell.
  if (samples.length === 0) return null

  return (
    <article id="sample" aria-labelledby="sample-heading" data-home-section="sample-lesson" className={cn(CELL, 'flex flex-col')}>
      <div className={cn(THUMB, 'flex flex-col justify-center p-4 sm:p-5')} style={skillAccent('execution')}>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {samples.map((sample, i) => (
            <li key={sample.id}>
              <TrackedLink
                href={`/lessons/${sample.slug}`}
                event="sample_lesson_card_click"
                args={{ lessonSlug: sample.slug, position: i + 1 }}
                className="flex min-h-12 items-center justify-between gap-4 px-4 text-body-sm font-semibold text-foreground transition-colors duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus motion-reduce:transition-none"
              >
                <span className="min-w-0 truncate">{sample.title}</span>
                <span className="shrink-0 font-normal text-ink-muted">{sample.minutes} min</span>
              </TrackedLink>
            </li>
          ))}
        </ul>
      </div>
      <h3 id="sample-heading" className={cn(CARD_TITLE, 'mt-5')}>
        Read a lesson first, no account
      </h3>
      <TrackedLink
        href={`/lessons/${samples[0].slug}`}
        event="home_secondary_cta_click"
        args={{ location: 'sample_lesson', target: 'sample_lesson' }}
        className={cn(LINK_QUIET, 'mt-1 self-start')}
      >
        Read lesson 1
        <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
      </TrackedLink>
    </article>
  )
}
