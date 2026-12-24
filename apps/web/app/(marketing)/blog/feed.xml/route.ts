import { BRAND } from '@/lib/brand'
import { blogPostPath, fetchBlogPosts } from '@/lib/blog'

export const dynamic = 'force-static'
export const revalidate = 300

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function GET() {
  const items = (await fetchBlogPosts()).slice(0, 50).map((p) => {
    const url = `${siteUrl}${blogPostPath(p.slug)}`
    return `<item><title>${xml(p.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(p.publishAt).toUTCString()}</pubDate><description>${xml(p.description)}</description></item>`
  })
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Prodily Blog</title><link>${siteUrl}/blog</link><description>Practical product management, worked through.</description><language>en</language>
${items.join('\n')}
</channel></rss>
`
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}
