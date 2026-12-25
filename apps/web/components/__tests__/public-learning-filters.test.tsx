/**
 * @vitest-environment jsdom
 */

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { BlogList } from '@/components/marketing/blog-list'
import { GlossarySearch } from '@/components/marketing/glossary-search'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const render = (node: ReactNode) => act(() => root.render(node))

/** Sets a controlled input the way typing does, so React sees the change. */
const type = (value: string) =>
  act(() => {
    const input = container.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })

const status = () => container.querySelector('[role="status"]')!.textContent

describe('glossary search', () => {
  it('opens the letters with a match, and goes back to the first letter when cleared', () => {
    render(
      <>
        <GlossarySearch total={2} />
        {['Agile', 'Moat'].map((term, i) => (
          <section key={term} data-letter>
            <details open={i === 0}>
              <article data-term>
                <h3>{term}</h3>
                <p>Meaning</p>
              </article>
            </details>
          </section>
        ))}
      </>,
    )
    const open = () => [...container.querySelectorAll('details')].map((d) => d.open)
    type('moat')
    expect(open()).toEqual([false, true])
    type('')
    expect(open()).toEqual([true, false])
  })

  it('hides rows and letters that do not match, says so, and restores them', () => {
    render(
      <>
        <GlossarySearch total={2} />
        <section data-letter>
          <article data-term>
            <h3>Agile</h3>
            <p>Short feedback loops</p>
          </article>
        </section>
        <section data-letter>
          <article data-term>
            <h3>Moat</h3>
            <p>Defensibility</p>
          </article>
        </section>
      </>,
    )
    const sections = [...container.querySelectorAll<HTMLElement>('[data-letter]')]
    expect(container.querySelector('input')!.getAttribute('aria-label')).toBe('Search the glossary')

    type('loops')
    expect(sections.map((s) => s.hidden)).toEqual([false, true])
    expect(status()).toBe('1 term found.')

    type('zzz')
    expect(status()).toBe('No terms match "zzz".')

    type('')
    expect(sections.map((s) => s.hidden)).toEqual([false, false])
  })
})

describe('blog category filter', () => {
  const post = (title: string, category: string) => ({
    href: `/blog/${title}`,
    category,
    title,
    description: 'd',
    publishAt: '2026-12-01T00:00:00Z',
    date: '1 December 2026',
    minutes: 5,
  })

  it('hides other categories but keeps them in the page', () => {
    render(<BlogList posts={[post('one', 'Careers'), post('two', 'Templates')]} />)
    const templates = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Templates')!
    act(() => templates.click())
    expect([...container.querySelectorAll('li')].map((li) => li.hidden)).toEqual([true, false])
    expect(container.textContent).toContain('one')
    expect(templates.getAttribute('aria-pressed')).toBe('true')
  })
})
