// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apiPost = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<{ ok: boolean }>>(async () => ({ ok: true })))
vi.mock('@/lib/api/client', () => ({ apiPost }))

import { ClickCounter } from '../layout/ClickCounter'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let listener: (event: MouseEvent) => void
let auxListener: (event: MouseEvent) => void = () => {}

/** jsdom cannot make a trusted event, so the listener is called with one that says it is. */
function click(selector: string, isTrusted = true) {
  listener({ isTrusted, target: document.querySelector(selector) } as unknown as MouseEvent)
}
const sent = () => apiPost.mock.calls.flatMap((call) => (call[1] as { clicks: unknown[] }).clicks)

beforeEach(async () => {
  vi.useFakeTimers()
  apiPost.mockClear()
  window.history.pushState({}, '', '/dashboard?token=abc')
  document.body.innerHTML = `
    <a id="link" href="/settings?token=abc#x"><span id="inner">Settings</span></a>
    <a id="anchor" href="#faq">FAQ</a>
    <div role="button" id="tracked" data-track="Notification" aria-label="x">Someone followed you</div>
    <div role="button" id="plain">Start</div>
    <div data-no-track><div role="button" id="hidden">Secret</div></div>
    <p id="text">words</p>
    <div id="mount"></div>`
  const add = vi.spyOn(document, 'addEventListener')
  root = createRoot(document.getElementById('mount')!)
  await act(async () => root.render(<ClickCounter />))
  listener = add.mock.calls.find(([type]) => type === 'click')![1] as typeof listener
  auxListener = (add.mock.calls.find(([type]) => type === 'auxclick')?.[1] as typeof listener) ?? (() => {})
  add.mockRestore()
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.useRealTimers()
})

describe('ClickCounter', () => {
  it('queues clicks and sends them after 30 seconds', () => {
    for (const id of ['#inner', '#anchor', '#tracked', '#plain', '#hidden', '#text']) click(id)
    click('#plain', false)
    vi.advanceTimersByTime(29_000)
    expect(apiPost).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(apiPost).toHaveBeenCalledWith('/api/clicks', expect.anything(), { keepalive: true })
    expect(sent()).toEqual([
      { path: '/dashboard', target: '/settings', kind: 'link' },
      { path: '/dashboard', target: '#', kind: 'link' },
      { path: '/dashboard', target: 'Notification', kind: 'button' },
      { path: '/dashboard', target: 'Start', kind: 'button' },
    ])
    vi.advanceTimersByTime(30_000)
    expect(apiPost).toHaveBeenCalledOnce()
  })

  it('counts a link opened in a new tab with the middle button, not a right click', () => {
    auxListener({ type: 'auxclick', isTrusted: true, button: 1, target: document.querySelector('#link') } as unknown as MouseEvent)
    auxListener({ type: 'auxclick', isTrusted: true, button: 1, target: document.querySelector('#plain') } as unknown as MouseEvent)
    auxListener({ type: 'auxclick', isTrusted: true, button: 2, target: document.querySelector('#link') } as unknown as MouseEvent)
    vi.advanceTimersByTime(30_000)
    expect(sent()).toEqual([{ path: '/dashboard', target: '/settings', kind: 'link' }])
  })

  it('sends at twenty queued and when the page is left', () => {
    for (let i = 0; i < 21; i++) click('#plain')
    expect(sent()).toHaveLength(20)
    window.dispatchEvent(new Event('pagehide'))
    expect(sent()).toHaveLength(21)
  })
})
