import { describe, expect, it } from 'vitest'
import { countedPage, viewSource } from '../page-views'
import { fetchBlogPosts } from '../blog'
import { LESSON_SLUGS } from '../curriculum/lesson-slugs.generated'

describe('countedPage', () => {
  it('counts pages that exist', async () => {
    const post = (await fetchBlogPosts())[0].slug
    const lesson = Object.values(LESSON_SLUGS)[0]
    for (const path of ['/', '/curriculum', `/blog/${post}`, `/lessons/${lesson}`, '/frameworks/rice']) {
      expect(await countedPage(path)).toBe(path)
    }
    expect(await countedPage('/blog/')).toBe('/blog')
  })
  it('never keeps a name or a certificate code', async () => {
    expect(await countedPage('/p/someone/capstones/discovery')).toBe('/p')
    expect(await countedPage('/verify/ABC-123')).toBe('/verify')
  })
  it('drops made-up and app pages', async () => {
    for (const path of ['/dashboard', '/blog/not-a-post', '/lessons/nope', '/glossary/zzz-nope', '/frameworks/rice/more', '/x']) {
      expect(await countedPage(path)).toBeNull()
    }
  })
})

describe('viewSource', () => {
  it.each([
    ['', '', 'direct', true],
    ['www.google.co.in', '', 'google', true],
    ['gemini.google.com', '', 'ai_assistant', true],
    ['mail.google.com', '', 'email', true],
    ['lnkd.in', '', 'linkedin', true],
    ['l.instagram.com', '', 'instagram', true],
    ['t.co', '', 'x', true],
    ['', 'email', 'email', true],
    ['www.google.com', 'linkedin', 'linkedin', true],
    ['some-site.example', '', 'other', true],
    ['dashboard.prodily.app', 'email', 'prodily', false],
  ])('%s + %s is %s', (host, utm, source, landing) => {
    expect(viewSource(host, utm)).toEqual({ source, landing })
  })
})
