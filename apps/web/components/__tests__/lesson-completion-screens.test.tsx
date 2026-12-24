/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ClientLesson } from '@/lib/academy/client-lesson'
import type { LessonProgressV2 } from '@/hooks/use-lesson-progress-v2'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// What the lesson shell shows after a quiz: the server's answer decides completion, the
// course ending, and what gets shared.

const hook = vi.hoisted(() => ({ status: 'in_progress', recordQuizAttempt: vi.fn() }))

vi.mock('@/hooks/use-lesson-progress-v2', () => ({
  useLessonProgressV2: () => ({
    progress: { status: hook.status, theory_read_at: '2026-01-01', quiz_score: null, quiz_attempts: 0, xp_earned: 0, completed_at: null },
    loading: false,
    error: null,
    recordQuizAttempt: hook.recordQuizAttempt,
    recordTheoryRead: vi.fn(),
    recordDeepDiveOpened: vi.fn(),
    markInProgress: vi.fn(),
  }),
}))
// Stands in for the lazily loaded QuizBlock: one button that submits.
vi.mock('next/dynamic', async () => {
  const { useLessonContextSafe } = await import('@/contexts/lesson-context')
  return {
    default: () =>
      function Submit() {
        const ctx = useLessonContextSafe()
        // eslint-disable-next-line prodily/no-raw-button -- a test stub
        return <button onClick={() => void ctx?.onQuizComplete?.([])}>submit quiz</button>
      },
  }
})
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('tab=quiz') }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@/contexts/breadcrumb-context', () => ({ useBreadcrumbs: () => ({ setBreadcrumbs: vi.fn() }) }))
vi.mock('@/lib/analytics', () => ({
  trackLessonStarted: vi.fn(),
  trackTheoryRead: vi.fn(),
  trackQuizCompleted: vi.fn(),
  trackLessonCompleted: vi.fn(),
  trackFirstLessonCompleted: vi.fn(),
  trackRecutExperimentExposed: vi.fn(),
  trackCoreViewed: vi.fn(),
  trackQuizStarted: vi.fn(),
  trackDeepDiveOpened: vi.fn(),
}))
vi.mock('@/lib/events/client-event-bus', () => ({ dispatchClientNotificationEvent: vi.fn(), showClientToast: vi.fn() }))
vi.mock('@/lib/api/hooks', () => ({ useApiQuery: () => ({ data: undefined, isLoading: false, mutate: vi.fn() }) }))
vi.mock('@/components/quick-start/QuickStartContext', () => ({ useQuickStartOptional: () => null }))
vi.mock('@/components/feedback/LessonFeedbackWidget', () => ({ LessonFeedbackWidget: () => null }))
vi.mock('@/components/capstones/LessonCapstonePreview', () => ({ LessonCapstonePreview: () => null }))
vi.mock('@/components/layout/lazy-modals', () => ({
  FirstSessionCelebrationModalLazy: () => null,
  ReferralInviteLauncherLazy: () => null,
  useOpenedOnce: (open: boolean) => open,
}))

import LessonPageContent from '@/app/(app)/academy/[moduleSlug]/[lessonId]/lesson-content'
import { marketingUrl } from '@/lib/hosts'

const lesson = {
  id: 'les_test01',
  title: 'Last Lesson',
  slug: 'lesson-090',
  module: 'capstone',
  difficulty: 2,
  blocks: [
    { blockId: 'q', type: 'quiz', questions: [] },
    { blockId: 'r', type: 'reflection', prompts: ['What did you learn?'] },
  ],
} as unknown as ClientLesson

let container: HTMLDivElement
let root: Root

async function submit(result: Record<string, unknown>, globalOrder = 90) {
  hook.recordQuizAttempt.mockResolvedValue({ score: 100, xpEarned: 0, ...result })
  act(() =>
    root.render(
      <LessonPageContent
        lesson={lesson}
        prevLessonUrl={null}
        nextLessonUrl={null}
        globalOrder={globalOrder}
        moduleNumber={9}
        moduleLessonNumber={10}
        moduleName="Capstone"
        theory={null}
        coreReadingMinutes={7}
        deepDiveReadingMinutes={4}
        initialProgress={{ status: hook.status as LessonProgressV2["status"], theory_read_at: "2026-01-01", quiz_score: null, quiz_attempts: 0, xp_earned: 0, completed_at: null }}
      />
    )
  )
  await act(async () => {
    Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'submit quiz')!.click()
  })
}

beforeEach(() => {
  hook.status = 'in_progress'
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.clearAllMocks()
})

describe('after the quiz', () => {
  it('shows the course ending, with the certificate page, once every lesson is complete', async () => {
    await submit({ isCompleted: true, isPassed: true, totalCompletedLessons: 90 }, 42)
    expect(container.textContent).toContain('all 90 lessons')
    expect(container.querySelector('a[href="/progress/certificates"]')).not.toBeNull()
  })

  it('shows the normal module screen when lesson 90 is done but others are not', async () => {
    await submit({ isCompleted: true, isPassed: true, totalCompletedLessons: 84 })
    expect(container.textContent).toContain('Module 9 Completed!')
    expect(container.textContent).not.toContain('all 90 lessons')
  })

  it('stays on the quiz when the server did not complete the lesson', async () => {
    await submit({ isCompleted: false, isPassed: false, totalCompletedLessons: 89 })
    expect(container.textContent).toContain('submit quiz')
  })

  it('does not celebrate a below-70 retake of an already completed lesson', async () => {
    hook.status = 'completed'
    await submit({ isCompleted: true, isPassed: false, totalCompletedLessons: 90 })
    expect(container.textContent).toContain('submit quiz')
  })

  it('shares the public lesson page, not the signed-in address', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { configurable: true, value: share })
    await submit({ isCompleted: true, isPassed: true, totalCompletedLessons: 84 })
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Share Achievement')!.click())
    expect(share.mock.calls[0][0].url).toBe(marketingUrl('/lessons/lesson-090'))
  })

  it('offers no public checkbox on the reflection', async () => {
    hook.status = 'completed'
    await submit({ isCompleted: false, isPassed: false })
    act(() => container.querySelector<HTMLButtonElement>('#tab-reflection')!.click())
    expect(container.querySelector('#reflection-content')).not.toBeNull()
    expect(container.querySelector('input[type="checkbox"]')).toBeNull()
  })
})
