import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/find-us-on-product-hunt.svg/route'
import { PRODUCT_HUNT_BADGE_PATH, PRODUCT_HUNT_BADGE_SOURCE } from '@/lib/launch/product-hunt-launch'

function stubUpstream(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => response())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('Product Hunt badge route', () => {
  it('lives at the path the footer uses', () => {
    expect(PRODUCT_HUNT_BADGE_PATH).toBe('/find-us-on-product-hunt.svg')
  })

  it('returns the badge without forwarding headers or passing on cookies', async () => {
    const fetchMock = stubUpstream(
      () => new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml', 'set-cookie': '__cf_bm=x' } })
    )
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/svg+xml')
    expect(res.headers.get('set-cookie')).toBeNull()
    expect(await res.text()).toBe('<svg/>')
    expect(fetchMock.mock.calls[0]?.[0]).toBe(PRODUCT_HUNT_BADGE_SOURCE)
    // X-Forwarded-Host makes Product Hunt answer 404, so no request headers are sent on.
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toBeUndefined()
  })

  it.each([
    ['a 404 page', () => new Response('<html/>', { status: 404, headers: { 'content-type': 'text/html' } })],
    ['a page instead of an image', () => new Response('<html/>', { headers: { 'content-type': 'text/html' } })],
    ['a network failure', () => Promise.reject(new Error('down'))],
  ])('does not cache %s', async (_name, response) => {
    stubUpstream(response)
    const res = await GET()
    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})
