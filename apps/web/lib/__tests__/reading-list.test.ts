import { describe, expect, it } from 'vitest'
import { READING_LIST, readingForModule, readingHref } from '@/config/reading-list'

describe('reading list', () => {
  it('lists each title once, with real lesson numbers', () => {
    expect(new Set(READING_LIST.map((r) => r.title)).size).toBe(READING_LIST.length)
    for (const item of READING_LIST) {
      expect(new Set(item.lessons).size, item.title).toBe(item.lessons.length)
      for (const n of item.lessons) expect(n >= 1 && n <= 90, `${item.title}: ${n}`).toBe(true)
    }
  })

  it('shows every item in exactly one of the nine modules, and none is empty', () => {
    const groups = Array.from({ length: 9 }, (_, i) => readingForModule(i + 1))
    expect(groups.flat()).toHaveLength(READING_LIST.length)
    expect(groups.every((g) => g.length > 0)).toBe(true)
  })

  it('gives every item a secure link, and every article or guide its own page', () => {
    for (const item of READING_LIST) {
      expect(readingHref(item)).toMatch(/^https:\/\//)
      if (item.kind !== 'book') expect(item.url, item.title).toBeDefined()
    }
  })

  it('searches Open Library by title and first author when a book has no free page', () => {
    const book = READING_LIST.find((r) => r.title === 'Made to Stick')!
    expect(readingHref(book)).toBe('https://openlibrary.org/search?q=Made+to+Stick+Chip+Heath')
  })
})
