/**
 * @vitest-environment jsdom
 */

import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// What the capstone page says about a reviewed capstone. "Private" can be the learner's own choice
// on an approved capstone, or the result of a review that asked for changes.

const apiGet = vi.hoisted(() => vi.fn())

vi.mock('next/link', () => ({ default: (props: React.ComponentProps<'a'>) => <a {...props} /> }))
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  apiGet: (...args: unknown[]) => apiGet(...args),
}))

import CapstonePage from '@/app/(app)/capstones/[module]/page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const params = Promise.resolve({ module: 'foundations' })
let container: HTMLDivElement
let root: Root

async function show(review: { is_public: boolean; reviewAction: string }) {
  apiGet.mockResolvedValue({
    ok: true,
    data: {
      userId: 'u1',
      status: 'reviewed',
      submission: {
        content: 'My work',
        submitted_at: '2026-12-01T00:00:00Z',
        review_feedback: 'Clear metrics.',
        is_public: review.is_public,
      },
      reviewAction: review.reviewAction,
      userProfile: { username: 'ada', isPortfolioPublic: true },
    },
  })
  await act(async () =>
    root.render(
      <React.Suspense>
        <CapstonePage params={params} />
      </React.Suspense>
    ))
  return container.textContent ?? ''
}

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('a reviewed capstone on the learner page', () => {
  it('approved and private: says so, and offers no resubmission the server would refuse', async () => {
    const text = await show({ is_public: false, reviewAction: 'approve' })
    expect(text).toContain('Your capstone was approved. It is private, so only you can see it.')
    expect(text).not.toContain('Edit and resubmit')
    expect(text).toContain('It is not shown on your public portfolio.')
    expect(text).not.toContain('Live and showcased')
    expect(text).not.toContain('part of your portfolio')
  })

  it('approved and public: says it is on the portfolio', async () => {
    const text = await show({ is_public: true, reviewAction: 'approve' })
    expect(text).toContain('is published on your public portfolio')
    expect(text).toContain('Live and showcased')
    expect(text).not.toContain('Edit and resubmit')
  })

  it('sent back for changes: offers to resubmit', async () => {
    const text = await show({ is_public: false, reviewAction: 'request_changes' })
    expect(text).toContain('Edit and resubmit')
    expect(text).not.toContain('Your capstone was approved')
  })
})
