import { getLessonPosition } from '@/lib/curriculum/lesson-position'
import { fetchCurriculumData } from '@/lib/lesson-loader'
import { contentCard } from '@/lib/og/content-card'

// force-static: without it the declared Request argument makes the card render on every request.
export const dynamic = 'force-static'
export const revalidate = 86400

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const curriculum = await fetchCurriculumData()
  const lesson = curriculum?.lessons.find((l) => l.slug === slug)
  if (!curriculum || !lesson) return new Response('Not found', { status: 404 })
  const { moduleNumber, lessonNumber } = getLessonPosition(lesson, curriculum)
  return contentCard({
    label: `Module ${moduleNumber}, lesson ${lessonNumber}`,
    title: lesson.title,
    footer: 'From the free product management course',
  })
}
