import { describe, expect, it } from 'vitest'
import { LESSON_SLUGS } from '@/lib/curriculum/lesson-slugs.generated'
import { D3_NEVER_STARTED_PATH } from '@/emails/templates/lifecycle/LifecycleEmail'

describe('day-3 never-started email target', () => {
  it('links to lesson 1 by a slug that exists in the generated lesson map', () => {
    const match = D3_NEVER_STARTED_PATH.match(/^\/academy\/([^/]+)\/([^/?]+)/)
    expect(match).not.toBeNull()
    const [, moduleSlug, slug] = match as RegExpMatchArray
    expect(moduleSlug).toBe('foundations')
    expect(Object.values(LESSON_SLUGS)).toContain(slug)
    expect(slug).toBe('what-is-product-management')
  })

  it('keeps the click attributable', () => {
    expect(D3_NEVER_STARTED_PATH).toContain('utm_campaign=d3_never_started')
  })
})
