'use client'

import { useEffect, useState } from 'react'

const LINK =
  'flex min-h-11 items-center rounded-[0.625rem] px-3.5 py-2 text-[0.9375rem] leading-snug text-ink-muted transition-colors duration-200 hover:bg-surface-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current=true]:bg-surface-muted aria-[current=true]:font-semibold aria-[current=true]:text-foreground'

/** Links to the sections of a long page, with the one being read marked. */
export function SectionNav({ items }: { items: readonly { id: string; label: string }[] }) {
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    // The watched area is everything above a line a quarter of the way down the screen,
    // so the section being read is the last heading inside it, however fast the scroll.
    const passed = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) passed.add(target.id)
          else passed.delete(target.id)
        }
        setCurrent(items.findLast((item) => passed.has(item.id))?.id ?? null)
      },
      { rootMargin: '1000000px 0px -75% 0px' },
    )
    for (const { id } of items) {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [items])

  return (
    <ol className="grid gap-0.5">
      {items.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`} aria-current={item.id === current ? 'true' : undefined} className={LINK}>
            {item.label}
          </a>
        </li>
      ))}
    </ol>
  )
}
