/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => window.location.pathname }))

import { EmailVisitBeacon } from '@/components/email/EmailVisitBeacon'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ID = '11111111-2222-4333-8444-555555555555'
const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
let root: Root

function open(path: string) {
  window.history.replaceState(null, '', path)
  act(() => root.render(<EmailVisitBeacon />))
  vi.advanceTimersByTime(2000)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockClear()
  root = createRoot(document.createElement('div'))
})
afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('EmailVisitBeacon', () => {
  it('strips a top-level id and reports it after two seconds', () => {
    open(`/dashboard?a=1&em=${ID}`)
    expect(window.location.search).toBe('?a=1')
    expect(fetchMock).toHaveBeenCalledWith('/api/email/visit', expect.objectContaining({ body: JSON.stringify({ id: ID }) }))
  })

  it('finds a nested id and keeps it in the address', () => {
    const path = `/login?next=${encodeURIComponent(`/onboarding?next=${encodeURIComponent(`/review?em=${ID}`)}`)}`
    open(path)
    expect(window.location.pathname + window.location.search).toBe(path)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('does not report for automated browsers', () => {
    vi.stubGlobal('navigator', { webdriver: true })
    open(`/dashboard?em=${ID}`)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
