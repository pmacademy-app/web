import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import robots from '../../app/robots'
import sitemap from '../../app/sitemap'
import { generateMetadata } from '../../app/(marketing)/blog/[slug]/page'
import { FOOTER_LINK_GROUPS } from '@/config/navigation'
import { BRAND } from '../brand'
import { fetchBlogPosts, formatPostDate, publishedPosts, relatedPosts, type BlogPost } from '../blog'
import { pathOwner } from '../hosts'
import { getBlogPostingSchema } from '../schema'
// The daily job's own checker, so CI and the job can never disagree.
import { addSources, applyEdits, sitesIn } from '../../../../scripts/blog/edits.mjs'
import { CATEGORIES, checkAll, checkPost, overlap } from '../../../../scripts/blog/rules.mjs'

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl).replace(/\/$/, '')

const post = (slug: string, publishAt: string, category = 'Guides') => ({ slug, publishAt, category }) as BlogPost

describe('blog content', () => {
  it('every post and backup post passes the publishing rules', () => {
    expect(checkAll()).toEqual([])
  })

  it('has a writing format for every category', () => {
    const formats = readFileSync('../../scripts/blog/FORMATS.md', 'utf8')
    for (const name of ['Every post', ...CATEGORIES]) expect(formats).toMatch(new RegExp(`^## ${name}\\r?$`, 'm'))
  })

  it('the rules reject a bad post', async () => {
    const [good] = await fetchBlogPosts()
    const paths = new Set(['/lessons/' + good.lesson])
    expect(checkPost({ ...good, title: '' }, [], paths)).toEqual(['title is missing'])
    const problems = checkPost({ ...good, body: `Short ${'\u2014'} [x](/nowhere) <b>hi</b>` }, [good], paths).join('\n')
    for (const expected of ['banned wording', 'goes nowhere', 'HTML', 'at least one table', 'slug already used']) {
      expect(problems).toContain(expected)
    }
  })

  it('rejects links that are not in the sources, however they are written', async () => {
    const [good] = await fetchBlogPosts()
    for (const link of ['[a](https://spam.example)', 'https://spam.example', 'www.spam.example', '[a][1]\n\n[1]: https://spam.example']) {
      expect(checkPost({ ...good, body: `${good.body}\n\n${link}` }, [], new Set()).join('\n')).toMatch(/not in sources|write links as/)
    }
  })

  it('applies an edit only when its text appears exactly once', async () => {
    const [good] = await fetchBlogPosts()
    const post = { ...good, title: 'Old $1 title', body: 'same same other' }
    const edit = (find: string, replace: string) => ({ find, replace, reason: '', blocking: true })
    const { post: edited, missed } = applyEdits(post, [edit('Old $1', 'New $&'), edit('same', 'x'), edit('absent', 'x'), edit('', 'x')])
    expect(edited.title).toBe('New $& title')
    expect(edited.body).toBe(post.body)
    expect(missed).toHaveLength(3)
    expect(post.title).toBe('Old $1 title')
  })

  it('adds a forgotten source only when the researcher opened that exact page', async () => {
    const [good] = await fetchBlogPosts()
    const post = { ...good, sources: [], body: '[Opened](https://a.example/x) and [guessed](https://a.example)' }
    expect(addSources(post, 'Read https://a.example/x, checked today.').sources).toEqual([{ title: 'a.example', url: 'https://a.example/x' }])
  })

  it('counts the different websites in a brief', () => {
    expect(sitesIn('https://a.example/x, https://www.a.example/y and https://b.example.')).toBe(2)
    expect(sitesIn('Nothing opened.')).toBe(0)
  })

  it('changes a source address in the list and in the text together', async () => {
    const [good] = await fetchBlogPosts()
    const post = { ...good, sources: [{ title: 'A', url: 'https://a.example' }], body: '[a](https://a.example) [b](https://a.example/b)' }
    const { post: edited, missed } = applyEdits(post, [{ find: 'https://a.example', replace: 'https://c.example', reason: '', blocking: true }])
    expect(missed).toEqual([])
    expect(edited.sources[0].url).toBe('https://c.example')
    expect(edited.body).toBe('[a](https://c.example) [b](https://a.example/b)')
  })

  it('measures copied text', () => {
    const text = 'one two three four five six seven eight nine ten'
    expect(overlap(text, text)).toBe(1)
    expect(overlap(text, 'nothing here is the same as the other text at all')).toBe(0)
  })
})

describe('blog publishing', () => {
  it('hides a post until its time, then lists newest first', () => {
    const posts = [post('old', '2026-12-24T12:00:00+05:30'), post('next', '2026-12-25T12:00:00+05:30')]
    const noon = Date.parse('2026-12-25T06:30:00Z')
    expect(publishedPosts(posts, noon - 1).map((p) => p.slug)).toEqual(['old'])
    expect(publishedPosts(posts, noon).map((p) => p.slug)).toEqual(['next', 'old'])
  })

  it('suggests the same category first and never the post itself', () => {
    const a = post('a', '', 'Careers')
    expect(relatedPosts(a, [a, post('b', ''), post('c', '', 'Careers')]).map((p) => p.slug)).toEqual(['c', 'b'])
  })

  it('keeps linking to old posts as new ones arrive', () => {
    const all = ['a', 'b', 'c', 'd', 'e'].map((slug) => post(slug, ''))
    expect(relatedPosts(all[1], all).map((p) => p.slug)).toEqual(['c', 'd', 'e'])
    expect(relatedPosts(all[4], all).map((p) => p.slug)).toEqual(['a', 'b', 'c'])
  })

  it('shows the Indian date', () => {
    expect(formatPostDate('2026-12-24T20:00:00Z')).toBe('25 December 2026')
  })

  it('returns noindex metadata for an unknown or unpublished post', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'no-such-post' }) })
    expect(meta.robots).toEqual({ index: false, follow: false })
  })
})

describe('blog discovery', () => {
  it('is in the sitemap, robots, footer and on the main site address', async () => {
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls).toContain(`${siteUrl}/blog`)
    for (const p of await fetchBlogPosts()) expect(urls).toContain(`${siteUrl}/blog/${p.slug}`)
    const rules = robots().rules
    expect((Array.isArray(rules) ? rules[0] : rules).allow).toContain('/blog')
    expect(FOOTER_LINK_GROUPS.flatMap((g) => g.links.map((l) => l.href))).toContain('/blog')
    expect(pathOwner('/blog/anything')).toBe('marketing')
  })

  it('describes each post with BlogPosting data', async () => {
    const [first] = await fetchBlogPosts()
    const schema = getBlogPostingSchema(first)
    expect(schema.headline).toBe(first.title)
    expect(schema.datePublished).toBe(first.publishAt)
    expect(schema.author.name).toBe('Aditya Gangwani')
    expect(schema.citation).toHaveLength(first.sources.length)
  })
})
