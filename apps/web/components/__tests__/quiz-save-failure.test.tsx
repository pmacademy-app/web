/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import QuizBlock from '@/blocks/quiz/QuizBlock'
import { LessonContextProvider, type QuizAttempt } from '@/contexts/lesson-context'
import type { BlockProps } from '@/renderer/registry'
import type { QuizSubmitProof } from '@/blocks/quiz/check-answer'
import { ApiRequestError } from '@/lib/api/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// A quiz result that did not reach the server must say so, keep the answers, and offer to
// send the same ones again.

let container: HTMLDivElement
let root: Root
const onQuizComplete = vi.fn<(attempts: QuizAttempt[], proof?: QuizSubmitProof) => Promise<unknown>>()

const failure = (status: number) =>
  new ApiRequestError({ kind: 'http', code: 'X', message: 'raw server text', status })

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

function button(text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))
}

async function finishQuiz(correctAnswer = 0) {
  const block = {
    type: 'quiz',
    questions: [{ id: 'q-les_test01-1', question: 'Pick', options: ['A', 'B'], correctAnswer }],
  } as unknown as BlockProps['block']
  act(() =>
    root.render(
      <LessonContextProvider lessonId="les_test01" onQuizComplete={onQuizComplete}>
        <QuizBlock block={block} lessonId="les_test01" />
      </LessonContextProvider>
    )
  )
  act(() => container.querySelectorAll<HTMLButtonElement>('[role="radio"]')[0].click())
  act(() => button('Confirm Answer')!.click())
  act(() => button('Finish Quiz')!.click())
  await flush()
}

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(0.999)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  onQuizComplete.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

describe('QuizBlock when the result cannot be saved', () => {
  it('says so, hides completion and XP, and resends the same attempts', async () => {
    onQuizComplete.mockRejectedValueOnce(failure(500))
    await finishQuiz()

    expect(container.querySelector('[role="alert"]')?.textContent).toContain('not saved')
    expect(container.textContent).not.toContain('Quiz Completed')
    expect(container.textContent).not.toContain('Flawless')
    expect(container.textContent).not.toContain('XP')
    expect(container.textContent).not.toContain('raw server text')

    onQuizComplete.mockResolvedValueOnce({ xpEarned: 30, isCompleted: true, correctCount: 1, totalQuestions: 1 })
    act(() => button('Save again')!.click())
    await flush()

    expect(onQuizComplete).toHaveBeenCalledTimes(2)
    expect(onQuizComplete.mock.calls[1][0]).toEqual(onQuizComplete.mock.calls[0][0])
    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(container.textContent).toContain('+30 XP')
  })

  it('asks an expired session to sign in again', async () => {
    onQuizComplete.mockRejectedValueOnce(failure(401))
    await finishQuiz()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Sign in again')
    expect(container.querySelector('a[href="/login"]')).not.toBeNull()
  })

  it('tells a rate-limited learner to wait', async () => {
    onQuizComplete.mockRejectedValueOnce(failure(429))
    await finishQuiz()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Wait')
  })

  it('below 70 percent and not completed: says what is needed', async () => {
    onQuizComplete.mockResolvedValueOnce({ xpEarned: 0, isCompleted: false, correctCount: 0, totalQuestions: 1 })
    await finishQuiz(1)
    expect(container.textContent).toContain('70% or more to complete this lesson')
  })

  it('below 70 percent on a completed lesson: says it stays completed', async () => {
    onQuizComplete.mockResolvedValueOnce({ xpEarned: 0, isCompleted: true, correctCount: 0, totalQuestions: 1 })
    await finishQuiz(1)
    expect(container.textContent).toContain('stays completed')
    expect(container.textContent).not.toContain('to complete this lesson')
  })
})
