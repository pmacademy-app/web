/**
 * @vitest-environment jsdom
 */

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FAQExplorer } from '@/components/marketing/faq-explorer'
import { FeaturedCapstoneCard } from '@/components/portfolio/FeaturedCapstoneCard'
import { PortfolioCapstones } from '@/components/portfolio/PortfolioCapstones'
import type { PublicCapstoneItem } from '@/lib/portfolio/portfolio-db'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllEnvs()
})

const CAPSTONE: PublicCapstoneItem = {
  id: 'c1',
  moduleNumber: 1,
  moduleSlug: 'foundations',
  moduleTitle: 'Foundations',
  title: 'Opportunity Brief',
  deliverableType: 'Brief',
  competencyCluster: 'strategy',
  content: 'Text',
  wordCount: 400,
  status: 'submitted',
  submittedAt: '2026-03-01T23:30:00.000Z',
  learningObjectives: [],
  reflection: null,
}

describe('portfolio dates', () => {
  it('shows the same day in every time zone, so the server and the browser agree', () => {
    vi.stubEnv('TZ', 'Asia/Kolkata')
    act(() =>
      root.render(
        <>
          <FeaturedCapstoneCard capstone={CAPSTONE}>Text</FeaturedCapstoneCard>
          <PortfolioCapstones capstones={[CAPSTONE]} />
        </>,
      ),
    )
    expect(container.textContent?.match(/Mar 1, 2026/g)).toHaveLength(2)
  })
})

describe('header search field', () => {
  it('filters the list, and its one clear button brings everything back', () => {
    act(() => root.render(<FAQExplorer header={{ title: 't', eyebrow: 'e', lead: 'l' }} />))
    const questions = () => container.querySelectorAll('button[aria-controls^="faq-answer-"]').length
    const all = questions()
    const input = container.querySelector<HTMLInputElement>('input[aria-label="Search questions"]')!
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'zzzz')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(questions()).toBe(0)
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Clear search"]')!.click())
    expect(questions()).toBe(all)
  })
})
