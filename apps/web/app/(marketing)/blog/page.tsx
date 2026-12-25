import type { Metadata } from 'next'
import Link from 'next/link'
import { BlogList } from '@/components/marketing/blog-list'
import { CtaCard, PageHead } from '@/components/marketing/site/page-parts'
import { BUTTON_WHITE, CONTAINER, SHEET, SPLIT_TITLE } from '@/components/marketing/styles'
import { HOME_CAPSTONES } from '@/config/marketing'
import { SignupLink } from '@/hooks/use-session-cta'
import { COURSE_TOTALS } from '@/lib/curriculum/module-meta'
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
  const [featured, ...rest] = await fetchBlogPosts()
  const rows = rest.map((post) => ({
    href: blogPostPath(post.slug),
    category: post.category,
    title: post.title,
    description: post.description,
    publishAt: post.publishAt,
    date: formatPostDate(post.publishAt),
    minutes: readingMinutes(post),
  }))

  return (
    <div>
      <PageHead
        title="Practical product management, worked through"
        lead="Full interview answers, filled-in templates, career guides and honest comparisons."
      />

      {featured && (
        <div className={cn(CONTAINER, 'relative -mt-6 md:-mt-11')}>
          <Link
            href={blogPostPath(featured.slug)}
            className={cn(SHEET, 'group grid gap-5 px-6 py-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] md:items-end md:gap-14 md:px-14 md:py-12')}
          >
            <span>
              <span className="text-[0.875rem] text-ink-muted">{featured.category}</span>
              <h2 className={cn(SPLIT_TITLE, 'mt-3 group-hover:text-primary')}>{featured.title}</h2>
            </span>
            <span className="text-ink-muted">
              <span className="block">{featured.description}</span>
              <span className="mt-4 block text-[0.875rem]">
                <time dateTime={featured.publishAt}>{formatPostDate(featured.publishAt)}</time>, {readingMinutes(featured)} min read
              </span>
            </span>
          </Link>
        </div>
      )}

      <div className={cn(CONTAINER, 'pt-10 md:pt-16')}>
        <BlogList posts={rows} />
      </div>

      <CtaCard title="Practise this for free" text={`${COURSE_TOTALS.lessons} lessons and ${HOME_CAPSTONES.length} capstones, free.`}>
        <SignupLink className={BUTTON_WHITE}>Start learning free</SignupLink>
      </CtaCard>
    </div>
  )
}
