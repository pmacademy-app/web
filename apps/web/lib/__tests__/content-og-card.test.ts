import { describe, it, expect } from 'vitest'
import { fetchBlogPosts } from '@/lib/blog'
import { GET as lessonCard } from '../../app/api/og/lessons/[slug]/route'
import { GET as blogCard } from '../../app/api/og/blog/[slug]/route'

const get = (card: typeof lessonCard, slug: string) =>
  card(new Request('http://localhost/api/og'), { params: Promise.resolve({ slug }) })

describe('lesson and blog share cards', () => {
  it('draws a PNG for a lesson and for a published post', async () => {
    const [post] = await fetchBlogPosts()
    for (const res of [await get(lessonCard, 'lesson-029'), await get(blogCard, post!.slug)]) {
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('image/png')
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(10_000)
    }
  })

  it('answers 404 for an unknown slug', async () => {
    expect((await get(lessonCard, 'lesson-999')).status).toBe(404)
    expect((await get(blogCard, 'nope')).status).toBe(404)
  })
})
