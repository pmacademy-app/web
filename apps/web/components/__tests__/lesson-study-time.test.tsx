// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { studyStage, useStudyTime } from '@/app/(app)/academy/[moduleSlug]/[lessonId]/use-study-time'
import { memoryCheck } from '@/lib/flashcards-service'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Tab = 'theory' | 'quiz'
function Reader({ tab }: { tab: Tab }) {
  useStudyTime('les_091713', tab)
  return null
}
function open(tab: Tab) {
  const root = createRoot(document.createElement('div'))
  const show = (next: Tab) => act(() => root.render(<Reader tab={next} />))
  show(tab)
  return { show, leave: () => act(() => root.unmount()) }
}

const sent = () => vi.mocked(fetch).mock.calls.map(([, init]) => JSON.parse(String(init?.body)))

describe('lesson study time', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('names how far the learner got', () => {
    expect([0, 30, 60, 80, 96].map((p) => studyStage('theory', p))).toEqual([0, 1, 2, 3, 4])
    expect(studyStage('quiz', 0)).toBe(5)
    expect(studyStage('flashcards', 100)).toBe(0)
  })

  it('sends a minute at a time, stops when the learner is idle and sends the rest on leaving', () => {
    const { leave } = open('theory')
    vi.advanceTimersByTime(60_000)
    expect(sent()).toEqual([{ seconds: 60, stage: 0 }])
    vi.advanceTimersByTime(600_000)
    expect(sent().reduce((sum, body) => sum + body.seconds, 0)).toBe(120)
    window.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(10_000)
    leave()
    expect(sent().at(-1)).toEqual({ seconds: 10, stage: 0 })
  })

  it('reports the quiz when it is opened', () => {
    const { show, leave } = open('theory')
    show('quiz')
    leave()
    expect(sent()).toEqual([{ seconds: 0, stage: 5 }])
  })
})

describe('memoryCheck', () => {
  const now = new Date('2026-12-26T10:00:00Z')
  const seen = (days: number, interval: number) => ({
    interval_days: interval,
    next_review_at: new Date(now.getTime() + (interval - days) * 86_400_000).toISOString(),
  })
  it('counts days since the card was last seen, not days since it was due', () => {
    expect(memoryCheck(seen(9, 6), 4, now)).toEqual({ days_since: 9, remembered: true })
    expect(memoryCheck(seen(31, 15), 2, now)).toEqual({ days_since: 31, remembered: false })
  })
  it('skips new cards and cards seen again the same day', () => {
    expect(memoryCheck(null, 5, now)).toBeNull()
    expect(memoryCheck(seen(0, 1), 5, now)).toBeNull()
  })
})
