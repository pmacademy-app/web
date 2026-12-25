/**
 * @vitest-environment jsdom
 */

import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The capstone workspace must not show an editor before it knows what the server holds, must open
// the saved revision on "Edit and resubmit", and must keep unsubmitted work.

const apiGet = vi.hoisted(() => vi.fn())
const apiPost = vi.hoisted(() => vi.fn())

vi.mock('next/link', () => ({ default: (props: React.ComponentProps<'a'>) => <a {...props} /> }))
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  apiGet: (...args: unknown[]) => apiGet(...args),
  apiPost: (...args: unknown[]) => apiPost(...args),
}))

import { getCapstoneDefinition } from '@/config/capstones'
import CapstonePage from '@/app/(app)/capstones/[module]/page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const params = Promise.resolve({ module: 'foundations' })
let container: HTMLDivElement
let root: Root

const ok = (data: Record<string, unknown>) => ({ ok: true, data: { userId: 'u1', ...data } })

async function mount() {
  await act(async () =>
    root.render(
      <React.Suspense>
        <CapstonePage params={params} />
      </React.Suspense>
    ))
}

const editor = () => container.querySelector<HTMLTextAreaElement>('#capstone-rich-editor')
const reflectionBox = () => container.querySelector<HTMLTextAreaElement>('[aria-label="Personal Reflection Text"]')!
const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!
const click = (label: string) => act(async () => button(label).click())

function type(el: HTMLTextAreaElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  localStorage.clear()
  apiGet.mockReset()
  apiPost.mockReset()
  apiPost.mockResolvedValue({ ok: true, data: {} })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('loading', () => {
  it('shows no editor and saves nothing while the capstone is loading', async () => {
    apiGet.mockReturnValue(new Promise(() => {}))
    await mount()

    expect(container.textContent).toContain('Loading your capstone')
    expect(editor()).toBeNull()
    expect(apiPost).not.toHaveBeenCalled()
  })

  it('offers Try again after a failed load, with no editor', async () => {
    apiGet.mockResolvedValueOnce({ ok: false, error: { status: 500, message: 'x' } })
    await mount()

    expect(container.textContent).toContain('We could not load your capstone')
    expect(editor()).toBeNull()

    apiGet.mockResolvedValue(ok({ status: 'draft', submission: { content: 'My server draft' } }))
    await click('Try again')

    expect(editor()?.value).toBe('My server draft')
  })
})

describe('revisions and unsubmitted work', () => {
  const reviewed = {
    status: 'reviewed',
    reviewAction: 'request_changes',
    submission: { content: 'Reviewed version', revision_content: 'Saved revision', review_feedback: 'More detail.' },
  }

  it('shows the reviewed version read-only, then opens the saved revision', async () => {
    apiGet.mockResolvedValue(ok(reviewed))
    await mount()

    expect(container.textContent).toContain('Reviewed version')
    expect(container.textContent).not.toContain('Saved revision')

    await click('Edit and resubmit')
    expect(editor()?.value).toBe('Saved revision')
  })

  it('keeps the reflection across a reload', async () => {
    apiGet.mockResolvedValue(ok({ status: 'draft', submission: { content: 'Draft' } }))
    await mount()
    type(reflectionBox(), 'What I learned')

    act(() => root.unmount())
    root = createRoot(container)
    await mount()

    expect(reflectionBox().value).toBe('What I learned')
  })

  it('names the missing section once the word count is met', async () => {
    apiGet.mockResolvedValue(ok({ status: 'draft', submission: { content: 'word '.repeat(600) } }))
    await mount()

    expect(container.textContent).toContain('Missing section or mention of')
    expect(container.textContent).not.toContain('words remaining')
  })

  it('says a capstone was already submitted when a save is refused, and offers a reload', async () => {
    vi.useFakeTimers()
    apiGet.mockResolvedValue(ok({ status: 'draft', submission: { content: 'Draft' } }))
    apiPost.mockResolvedValue({
      ok: false,
      error: { status: 409, code: 'INVALID_STATE', message: 'This capstone was already submitted.' },
    })
    await mount()
    type(editor()!, 'Newer text')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })
    vi.useRealTimers()

    expect(container.textContent).toContain('This capstone was already submitted.')
    expect(container.textContent).not.toContain('Saved Locally')
    expect(button('Reload')).toBeTruthy()
    expect(editor()?.value).toBe('Newer text')
  })
})

describe('the brief', () => {
  it('shows the facts, the score scale, the examples and the self-check of the current brief', async () => {
    apiGet.mockResolvedValue(ok({ status: 'draft', briefVersion: 2, submission: null }))
    await mount()

    expect(container.querySelector('details table')).not.toBeNull()
    for (const text of ['How it is scored', 'A weak and a strong example', 'Check before you submit', 'a 2 or more']) {
      expect(container.textContent).toContain(text)
    }
  })

  it('keeps work written on the old brief with the old brief', async () => {
    apiGet.mockResolvedValue(ok({ status: 'draft', briefVersion: 1, submission: { content: 'My draft' } }))
    await mount()

    expect(container.textContent).toContain(getCapstoneDefinition('foundations', 1)!.scenario)
    expect(container.textContent).not.toContain('Data pack')
  })

  it('lets a learner improve approved work, starting from the approved version', async () => {
    apiGet.mockResolvedValue(
      ok({ status: 'reviewed', reviewAction: 'approve', briefVersion: 1, submission: { content: 'Approved text' } })
    )
    await mount()
    await click('Improve this work')

    expect(editor()?.value).toBe('Approved text')
  })

  it('never shows a made-up portfolio link', async () => {
    apiGet.mockResolvedValue(
      ok({ status: 'submitted', submission: { content: 'Sent', is_public: true }, userProfile: { isPortfolioPublic: true } })
    )
    await mount()

    expect(container.textContent).not.toContain('/p/you')
  })
})
