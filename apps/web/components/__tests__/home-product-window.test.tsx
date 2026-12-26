/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/lib/analytics', () => ({}))

import { ProductWindow } from '@/components/marketing/sections/product-window'

const QUIZ = { question: 'Q?', options: ['one', 'two', 'three', 'four'], correct: 2, explanation: 'Because.' }

describe('homepage product window', () => {
  it('opens on the capstone, moves with arrow keys and marks the quiz answer', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    act(() =>
      root.render(
        <ProductWindow moduleTitle="M" lessons={[]} quiz={QUIZ} lesson="LESSON" capstone="CAPSTONE" portfolio="PORTFOLIO" />,
      ),
    )
    const tabs = () => [...container.querySelectorAll<HTMLElement>('[role="tab"]')]
    const panel = () => container.querySelector('[role="tabpanel"]:not([hidden])')!

    expect(tabs().map((t) => t.textContent)).toEqual(['Lesson', 'Quiz', 'Capstone', 'Portfolio'])
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true')
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, -1, 0, -1])
    expect(panel().textContent).toBe('CAPSTONE')

    await act(async () => {
      tabs()[2].focus()
      tabs()[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    })
    expect(document.activeElement).toBe(tabs()[1])
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true')

    const option = (text: string) => [...panel().querySelectorAll('button')].find((b) => b.textContent?.endsWith(text))!
    act(() => option('one').click())
    expect(panel().querySelector('[aria-live]')!.textContent).toBe('Not quite, it is C. Because.')
    act(() => option('three').click())
    expect(panel().querySelector('[aria-live]')!.textContent).toBe('Correct. Because.')

    act(() => root.unmount())
    container.remove()
  })
})
