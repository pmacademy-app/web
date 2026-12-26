/**
 * Audit 2026-12: production listed no /p/ address. The sitemap was built once, without the
 * service key, and the empty list stayed for ever.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ entries: vi.fn() }))

vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => ({}) }))
vi.mock('@/lib/portfolio/portfolio-db', () => ({ getPublicPortfolioSitemapEntries: mocks.entries }))

import sitemap, { revalidate } from '../../app/sitemap'
import nextConfig from '../../next.config'

afterEach(() => vi.restoreAllMocks())

describe('sitemap portfolios', () => {
  it('is rebuilt after the deploy, with the content files it reads', () => {
    expect(revalidate).toBe(3600)
    expect(nextConfig.outputFileTracingIncludes?.['/sitemap.xml']).toContain('../../content/blog/*.json')
  })

  it('logs an error when no portfolio comes back, instead of staying silent', async () => {
    mocks.entries.mockResolvedValue([])
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    await sitemap()

    expect(error).toHaveBeenCalledWith(expect.stringContaining('[sitemap] No public portfolios'))
  })

  it('lists only portfolios with finished work, and stays quiet when there is one', async () => {
    mocks.entries.mockResolvedValue([
      { username: 'Asha', createdAt: '2026-10-01T00:00:00Z', capstones: [{ moduleSlug: 'm1', submittedAt: '2026-10-02T00:00:00Z' }] },
      { username: 'Empty', createdAt: '2026-10-01T00:00:00Z', capstones: [] },
    ])
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    const urls = (await sitemap()).map((e) => e.url)

    expect(urls.filter((url) => url.includes('/p/')).map((url) => url.split('/p/')[1])).toEqual(['asha', 'asha/capstones/m1'])
    expect(error).not.toHaveBeenCalled()
  })
})
