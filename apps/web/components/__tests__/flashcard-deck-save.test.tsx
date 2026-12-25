/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import FlashcardDeckBlock from '@/blocks/flashcards/FlashcardDeckBlock'
import type { BlockProps } from '@/renderer/registry'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The deck shows only XP the server awarded, and never hides a failed save.

let container: HTMLDivElement
let root: Root
const fetchMock = vi.fn()

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function rate() {
  act(() => container.querySelector<HTMLElement>('[aria-label^="Front of flashcard"]')!.click())
  await act(async () => {
    button('Good')!.click()
    await new Promise((r) => setTimeout(r, 0))
  })
}

function button(text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))
}

function mount() {
  const block = { type: 'flashcardDeck', cards: [{ id: 'fc-les_test01-1', front: 'F', back: 'B' }] }
  act(() => root.render(<FlashcardDeckBlock block={block as unknown as BlockProps['block']} lessonId="les_test01" />))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('FlashcardDeckBlock saving', () => {
  it('shows the XP the server returned', async () => {
    fetchMock.mockResolvedValue(json(200, { xpEarned: 5 }))
    mount()
    await rate()
    expect(container.textContent).toContain('Deck Completed')
    expect(container.textContent).toContain('+5 XP')
  })

  it('shows no XP line when nothing was awarded', async () => {
    fetchMock.mockResolvedValue(json(200, { xpEarned: 0 }))
    mount()
    await rate()
    expect(container.textContent).toContain('Deck Completed')
    expect(container.textContent).not.toContain('XP')
  })

  it('says a review was not saved and retries it before finishing', async () => {
    fetchMock.mockResolvedValueOnce(json(500, { error: 'boom' })).mockResolvedValueOnce(json(200, { xpEarned: 2 }))
    mount()
    await rate()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('not saved')
    expect(container.textContent).not.toContain('Deck Completed')

    await act(async () => {
      button('Try again')!.click()
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(fetchMock.mock.calls[1][1].body).toBe(fetchMock.mock.calls[0][1].body)
    expect(container.textContent).toContain('+2 XP')
  })
})
