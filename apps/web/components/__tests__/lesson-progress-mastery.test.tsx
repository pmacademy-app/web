/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useLessonProgressV2, type LessonProgressV2 } from '@/hooks/use-lesson-progress-v2'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The optimistic progress row follows what the server says it stored.

const api = vi.hoisted(() => ({ apiPost: vi.fn(), mutate: vi.fn() }))
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiPost: api.apiPost,
}))
vi.mock('@/lib/api/hooks', () => ({
  useApiQuery: () => ({ data: undefined, isLoading: false, mutate: api.mutate }),
}))

const row: LessonProgressV2 = {
  status: 'in_progress',
  theory_read_at: '2026-01-01',
  quiz_score: null,
  quiz_attempts: 0,
  xp_earned: 0,
  completed_at: null,
}

async function submit(data: Record<string, unknown>) {
  api.apiPost.mockResolvedValue({ ok: true, data })
  let record!: ReturnType<typeof useLessonProgressV2>['recordQuizAttempt']
  function Probe() {
    const hook = useLessonProgressV2('les_test01', row)
    React.useEffect(() => {
      record = hook.recordQuizAttempt
    })
    return null
  }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(<Probe />))
  await act(async () => {
    await record([])
  })
  act(() => root.unmount())
  const update = api.mutate.mock.calls[0][0] as (prev: LessonProgressV2) => LessonProgressV2
  return update
}

beforeEach(() => vi.clearAllMocks())

describe('recordQuizAttempt optimistic status', () => {
  it('stays in progress when the server did not complete the lesson', async () => {
    const next = (await submit({ isCompleted: false, scorePercentage: 40 }))(row)
    expect(next.status).toBe('in_progress')
    expect(next.completed_at).toBeNull()
  })

  it('completes when the server completed it', async () => {
    const next = (await submit({ isCompleted: true, scorePercentage: 80 }))(row)
    expect(next.status).toBe('completed')
    expect(next.completed_at).not.toBeNull()
  })
})
