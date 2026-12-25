'use client'

import { useState } from 'react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { HAIRLINE_ROWS } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

export interface BlogRow {
  href: string
  category: string
  title: string
  description: string
  publishAt: string
  date: string
  minutes: number
}

/** Post rows with a category filter. Every post is in the server HTML. */
export function BlogList({ posts }: { posts: BlogRow[] }) {
  const [category, setCategory] = useState('All')
  const categories = ['All', ...[...new Set(posts.map((post) => post.category))].sort()]

  return (
    <>
      <div role="group" aria-label="Filter posts by category" className="mb-7 flex gap-1.5 overflow-x-auto p-1 md:-ml-4 md:flex-wrap">
        {categories.map((name) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
            className="min-h-11 shrink-0 rounded-xl px-4 text-[1rem] text-ink-body aria-pressed:bg-surface-muted aria-pressed:font-semibold aria-pressed:text-foreground"
          >
            {name}
          </Button>
        ))}
      </div>
      <ul className={HAIRLINE_ROWS}>
        {posts.map((post) => (
          <li key={post.href} hidden={category !== 'All' && post.category !== category}>
            <Link
              href={post.href}
              className={cn(
                'group grid gap-2 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:grid-cols-[9.375rem_minmax(0,1fr)_9.375rem] md:items-baseline md:gap-8 md:py-7',
              )}
            >
              <span className="text-ink-muted">{post.category}</span>
              <span>
                <h2 className="font-display text-[clamp(1.25rem,1.9vw,1.5625rem)] font-semibold leading-snug tracking-[-0.022em] text-foreground group-hover:text-primary">
                  {post.title}
                </h2>
                <span className="mt-2 block max-w-[42em] text-[1rem] text-ink-muted">{post.description}</span>
              </span>
              <span className="text-[0.875rem] text-ink-muted md:text-right">
                <time dateTime={post.publishAt}>{post.date}</time>
                <span className="block">{post.minutes} min read</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
