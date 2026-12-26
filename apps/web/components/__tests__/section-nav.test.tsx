/**
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { SectionNav } from '@/components/marketing/site/section-nav'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => vi.unstubAllGlobals())

it('marks the last section that has passed the reading line', () => {
  let notify: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => {}
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof notify) {
        notify = cb
      }
      observe() {}
      disconnect() {}
    },
  )
  document.body.innerHTML = '<div id="nav"></div><h2 id="a"></h2><h2 id="b"></h2>'
  const host = document.getElementById('nav')!
  const root = createRoot(host)
  act(() => root.render(<SectionNav items={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} />))
  const current = () => host.querySelector('[aria-current="true"]')?.textContent
  const move = (id: string, isIntersecting: boolean) =>
    act(() => notify([{ target: document.getElementById(id)!, isIntersecting }]))

  expect(current()).toBeUndefined()
  move('a', true)
  expect(current()).toBe('A')
  move('b', true)
  expect(current()).toBe('B')
  move('b', false)
  expect(current()).toBe('A')
  act(() => root.unmount())
})
