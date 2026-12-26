import { notFound } from 'next/navigation'
import { describe, expect, it, vi } from 'vitest'

import sitemap from '@/app/sitemap'
import ReviewsPage from '@/app/(marketing)/reviews/page'
import { FOOTER_LINK_GROUPS } from '@/config/navigation'
import { PUBLIC_TESTIMONIALS_ENABLED } from '@/config/testimonials'
import { TestimonialsService } from '@/lib/feedback/published-testimonials'

const from = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => ({ from }) }))
vi.mock('@/lib/portfolio/portfolio-db', () => ({ getPublicPortfolioSitemapEntries: async () => [] }))

/** Owner decision 2026-12-25: the published rows were not real learner feedback. */
describe('public testimonials are switched off', () => {
  it('serves none to the homepage and API, without reading the database', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://mock.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'mock-key')
    expect(PUBLIC_TESTIMONIALS_ENABLED).toBe(false)
    expect(await TestimonialsService.getPublishedTestimonials()).toEqual([])
    expect(from).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })

  it('returns 404 for /reviews and links to it nowhere', async () => {
    // The real notFound() throws; vitest.setup.ts stubs it.
    vi.mocked(notFound).mockImplementationOnce(() => {
      throw new Error('404')
    })
    await expect(ReviewsPage()).rejects.toThrow('404')
    expect(FOOTER_LINK_GROUPS.flatMap((g) => g.links).map((l) => l.href)).not.toContain('/reviews')
    expect((await sitemap()).some((e) => e.url.endsWith('/reviews'))).toBe(false)
  })
})
