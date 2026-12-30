/**
 * @vitest-environment jsdom
 */

import { afterEach, expect, it, vi } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const apiPost = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ ok: true, data: { success: true } })))
vi.mock('@/lib/api/client', () => ({ apiPost }))

import { ContextualFeedbackModal } from '@/components/feedback/ContextualFeedbackModal'

let root: Root | null = null
afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
})

it('sends the page the feedback is about, without its query', async () => {
  window.history.replaceState(null, '', '/academy/foundations/what-is-pm?token=secret')
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(<ContextualFeedbackModal isOpen promptKey="p1" onClose={() => {}} />))
  await act(async () =>
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  )
  expect(apiPost).toHaveBeenCalledWith(
    '/api/feedback',
    expect.objectContaining({ promptKey: 'p1', pageUrl: '/academy/foundations/what-is-pm' })
  )
})
