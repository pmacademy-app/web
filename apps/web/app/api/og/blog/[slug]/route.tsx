import { fetchBlogPosts } from '@/lib/blog'
import { contentCard } from '@/lib/og/content-card'

// force-static: without it the declared Request argument makes the card render on every request.
// Short, so a card asked for before its post is out does not stay missing (see lib/blog.ts).
export const dynamic = 'force-static'
export const revalidate = 300

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = (await fetchBlogPosts()).find((p) => p.slug === slug)
  if (!post) return new Response('Not found', { status: 404 })
  return contentCard({ label: post.category, title: post.title, footer: 'prodily.app/blog' })
}
