import type { Metadata } from 'next'
import Link from 'next/link'
import { CARD, CARD_INTERACTIVE, EYEBROW } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { blogPostPath, fetchBlogPosts, formatPostDate, readingMinutes } from '@/lib/blog'
import { cn } from '@/lib/utils'

// Short, so a scheduled post appears within minutes of its publishAt time.
export const revalidate = 300

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
const title = 'Product Management Blog: Interviews, Careers and Templates | Prodily'
const description =
  'Worked interview answers, filled-in templates, career guides and honest comparisons for people starting out in product management. A new post every day.'

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: {
    canonical: `${siteUrl}/blog`,
    types: { 'application/rss+xml': `${siteUrl}/blog/feed.xml` },
  },
  openGraph: {
    title: { absolute: title },
    description,
    url: `${siteUrl}/blog`,
    type: 'website',
    images: [
      {
        url: `${siteUrl}${BRAND.assets.ogImage}`,
        width: BRAND.assets.ogImageDimensions.width,
        height: BRAND.assets.ogImageDimensions.height,
        alt: 'Prodily Blog',
      },
    ],
  },
  twitter: { card: 'summary_large_image', title: { absolute: title }, description, images: [`${siteUrl}${BRAND.assets.ogImage}`] },
}

export default async function BlogPage() {
  const posts = await fetchBlogPosts()
  return (
    <div className="container mx-auto max-w-5xl space-y-12 px-5 pb-20 pt-24 lg:px-8 lg:pb-28 lg:pt-32">
      <header className="max-w-3xl space-y-4">
        <p className={EYEBROW}>Blog</p>
        <h1 className="text-4xl font-semibold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-5xl">
          Practical product management, worked through.
        </h1>
        <p className="text-body-lg leading-relaxed text-ink-muted">
          Full interview answers, filled-in templates, career guides and honest comparisons.
        </p>
      </header>

      <ul className="grid gap-4 md:grid-cols-2">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link href={blogPostPath(post.slug)} className={cn(CARD, CARD_INTERACTIVE, 'flex h-full flex-col gap-3 p-6')}>
              <span className="text-body-sm font-semibold text-primary">{post.category}</span>
              <h2 className="text-xl font-semibold leading-snug tracking-tight text-foreground">{post.title}</h2>
              <p className="text-body-sm leading-relaxed text-ink-muted">{post.description}</p>
              <p className="mt-auto pt-2 text-body-sm text-ink-muted">
                <time dateTime={post.publishAt}>{formatPostDate(post.publishAt)}</time> · {readingMinutes(post)} min read
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
