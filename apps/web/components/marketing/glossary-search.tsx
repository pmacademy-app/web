'use client'

import { useState } from 'react'

import { SearchField } from '@/components/marketing/site/search-field'

/**
 * Filters the server-rendered glossary rows in place, so all the terms stay in the HTML
 * once and are not sent a second time as client data.
 */
export function GlossarySearch({ total }: { total: number }) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(total)

  const search = (value: string) => {
    setQuery(value)
    const needle = value.trim().toLowerCase()
    let count = 0
    document.querySelectorAll<HTMLElement>('[data-letter]').forEach((section) => {
      let any = false
      section.querySelectorAll<HTMLElement>('[data-term]').forEach((row) => {
        const text = `${row.querySelector('h3')?.textContent} ${row.querySelector('p')?.textContent}`
        const hit = !needle || text.toLowerCase().includes(needle)
        row.hidden = !hit
        if (hit) {
          any = true
          count++
        }
      })
      section.hidden = !any
    })
    setFound(count)
  }

  return (
    <div className="max-w-[32rem]">
      <SearchField label="Search the glossary" value={query} onChange={search} />
      <p role="status" className="mt-3 text-[0.9375rem] text-ink-muted empty:hidden">
        {query.trim() ? (found === 0 ? `No terms match "${query.trim()}".` : `${found} ${found === 1 ? 'term' : 'terms'} found.`) : ''}
      </p>
    </div>
  )
}
