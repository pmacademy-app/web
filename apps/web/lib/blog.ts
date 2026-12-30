import path from 'path'
import { readdir, readFile } from 'fs/promises'
import { cache } from 'react'
import { appHref } from '@/lib/hosts'

/**
 * Blog posts: one JSON file per post in content/blog, named after its slug.
 *
 * scripts/blog/rules.mjs is the gate on their content (the daily job runs it before it
 * commits, and lib/__tests__/blog.test.ts runs it in CI), so this file only reads them.
 *
 * `publishAt` is when a post appears. The daily job commits a post hours early and the
 * pages revalidate every few minutes, so a late GitHub schedule does not move the time
 * readers see it.
 */
export interface BlogPost {
  slug: string
  title: string
  seoTitle: string
  description: string
  category: string
  publishAt: string
  updatedAt?: string
  answer: string
  body: string
  faqs: { question: string; answer: string }[]
  sources: { title: string; url: string }[]
  /** Lesson slug the post leads to, for example "lesson-029". */
  lesson: string
}

// process.cwd() is apps/web, both in Next and in vitest.
const BLOG_DIR = path.resolve(process.cwd(), '..', '..', 'content', 'blog')

/** Published posts, newest first. */
export const fetchBlogPosts = cache(async (): Promise<BlogPost[]> => {
  const files = (await readdir(BLOG_DIR)).filter((f) => f.endsWith('.json'))
  const posts = await Promise.all(
    files.map(async (f) => JSON.parse(await readFile(path.join(BLOG_DIR, f), 'utf-8')) as BlogPost)
  )
  return publishedPosts(posts, Date.now())
})

export function publishedPosts(posts: BlogPost[], now: number): BlogPost[] {
  return posts
    .filter((p) => Date.parse(p.publishAt) <= now)
    .sort((a, b) => Date.parse(b.publishAt) - Date.parse(a.publishAt) || a.slug.localeCompare(b.slug))
}

/** Up to three other posts, same category first. Starts after this post and wraps round, so old posts keep getting links. */
export function relatedPosts(post: BlogPost, posts: BlogPost[]): BlogPost[] {
  const at = posts.findIndex((p) => p.slug === post.slug)
  const others = [...posts.slice(at + 1), ...posts.slice(0, Math.max(at, 0))]
  const same = others.filter((p) => p.category === post.category)
  return [...same, ...others.filter((p) => p.category !== post.category)].slice(0, 3)
}

export function blogPostPath(slug: string): string {
  return `/blog/${slug}`
}

export function readingMinutes(post: BlogPost): number {
  return Math.max(1, Math.round(post.body.split(/\s+/).length / 220))
}

/** "24 December 2026", always in Indian time so the server's own zone never shifts the day. */
export function formatPostDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
}

/** Signup link tagged for blog attribution. */
export function blogSignupHref(slug: string): string {
  const params = new URLSearchParams({ utm_source: 'blog', utm_medium: 'seo', utm_campaign: slug })
  return appHref(`/signup?${params.toString()}`)
}
