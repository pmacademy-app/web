import { PRODUCT_HUNT_BADGE_SOURCE } from '@/lib/launch/product-hunt-launch'

const ONE_HOUR_SECONDS = 3600

export const dynamic = 'force-dynamic'

/**
 * Serves the Product Hunt badge from our own address, so their CDN sets no cookie on
 * visitors. A next.config.ts rewrite cannot do this: Vercel adds X-Forwarded-Host, and
 * Product Hunt answers 404 to any request that carries it. This sends a clean request.
 */
export async function GET(): Promise<Response> {
  try {
    const upstream = await fetch(PRODUCT_HUNT_BADGE_SOURCE, {
      next: { revalidate: ONE_HOUR_SECONDS },
      signal: AbortSignal.timeout(5000),
    })
    if (upstream.ok && upstream.headers.get('content-type')?.startsWith('image/svg+xml')) {
      return new Response(await upstream.text(), {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': `public, max-age=300, s-maxage=${ONE_HOUR_SECONDS}, stale-while-revalidate=86400`,
          // No effect inside <img>. Stops the file from opening as a page on our origin.
          'Content-Disposition': 'attachment; filename="find-us-on-product-hunt.svg"',
        },
      })
    }
  } catch {
    // Timeout or network failure: answered below, and never cached.
  }
  return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } })
}
