import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Breadcrumb } from '@/components/marketing/breadcrumb'
import { PageHead } from '@/components/marketing/site/page-parts'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_TITLE,
  HAIRLINE_ROWS,
  LINK_TEXT,
  SECTION_END,
  TINT_PANEL,
} from '@/components/marketing/styles'
import MarkdownRenderer from '@/components/ui/MarkdownRenderer'
import { BRAND } from '@/lib/brand'
import { blogPostPath, blogSignupHref, fetchBlogPosts, formatPostDate, readingMinutes, relatedPosts } from '@/lib/blog'
import { getBlogPostingSchema, getBreadcrumbSchema, getFAQPageSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { contentOgCardPath } from '@/lib/og/card-paths'
import { cn } from '@/lib/utils'

// A scheduled post is a 404 until its publishAt time. This is how long that answer is kept.
export const revalidate = 300

interface PageProps {
  params: Promise<{ slug: string }>
}

const ARTICLE = cn(
  'break-words text-[1.09375rem] leading-[1.7] text-foreground md:text-[1.15625rem]',
  '[&_p]:my-[1.375rem] [&_h2]:mt-14 [&_h2]:mb-[1.125rem] [&_h2]:font-display [&_h2]:text-[clamp(1.6875rem,2.5vw,2.125rem)] [&_h2]:font-bold [&_h2]:leading-tight [&_h2]:tracking-[-0.035em] [&_h2]:text-foreground',
  '[&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:font-display [&_h3]:text-[1.375rem] [&_h3]:font-bold [&_h3]:leading-snug [&_h3]:text-foreground',
  '[&_ul]:my-[1.375rem] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ol]:my-[1.375rem] [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5',
  '[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
  '[&_blockquote]:my-6 [&_blockquote]:border-l-2 [&_blockquote]:border-brand [&_blockquote]:pl-5',
  '[&_table]:my-7 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:text-[0.96875rem] [&_table]:leading-normal',
  '[&_th]:border [&_th]:border-border [&_th]:bg-surface-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold',
  '[&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_pre]:whitespace-pre-wrap [&_img]:h-auto [&_img]:max-w-full'
)

const SUB_TITLE = 'font-display text-[clamp(1.6875rem,2.5vw,2.125rem)] font-bold tracking-[-0.035em] text-foreground'

async function getPost(slug: string) {
  const posts = await fetchBlogPosts()
  return { posts, post: posts.find((p) => p.slug === slug) }
}

export async function generateStaticParams() {
  return (await fetchBlogPosts()).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { post } = await getPost((await params).slug)
  if (!post) return { title: 'Post Not Found', robots: { index: false, follow: false } }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const url = `${siteUrl}${blogPostPath(post.slug)}`
  const image = `${siteUrl}${contentOgCardPath('blog', post.slug)}`
  return {
    title: post.seoTitle,
    description: post.description,
    authors: [{ name: 'Aditya Gangwani', url: 'https://adityagangwani.me' }],
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description: post.description,
      url,
      type: 'article',
      publishedTime: post.publishAt,
      modifiedTime: post.updatedAt ?? post.publishAt,
      images: [
        {
          url: image,
          width: BRAND.assets.ogImageDimensions.width,
          height: BRAND.assets.ogImageDimensions.height,
          alt: post.title,
        },
      ],
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description, images: [image] },
  }
}

export default async function BlogPostPage({ params }: PageProps) {
  const { post, posts } = await getPost((await params).slug)
  if (!post) notFound()

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl
  const schemas = [
    getBlogPostingSchema(post),
    getFAQPageSchema(post.faqs),
    getBreadcrumbSchema([
      { name: 'Home', url: siteUrl },
      { name: 'Blog', url: `${siteUrl}/blog` },
      { name: post.title, url: `${siteUrl}${blogPostPath(post.slug)}` },
    ]),
  ]

  return (
    <article>
      {schemas.map((schema) => (
        <script key={schema['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      ))}

      <PageHead
        title={post.title}
        above={<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Blog', href: '/blog' }, { label: post.category }]} />}
      >
        <p className="text-ink-muted">
          By{' '}
          <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={LINK_TEXT}>
            Aditya Gangwani
          </a>
          , founder of {BRAND.fullName} · <time dateTime={post.publishAt}>{formatPostDate(post.publishAt)}</time>
          {post.updatedAt && (
            <>
              {' '}· Updated <time dateTime={post.updatedAt}>{formatPostDate(post.updatedAt)}</time>
            </>
          )}
          {' '}· {readingMinutes(post)} min read
        </p>
      </PageHead>

      <div className={cn(SECTION_END, 'mx-auto w-full max-w-[50rem] px-5 pt-10 md:pt-[4.5rem]')}>
        <p className="border-b border-border pb-9 text-[clamp(1.3125rem,1.9vw,1.625rem)] font-medium leading-normal text-foreground">
          {post.answer}
        </p>

        <MarkdownRenderer content={post.body} className={cn(ARTICLE, 'site-table mt-9')} />

        <section aria-labelledby="faq" className="mt-14">
          <h2 id="faq" className={SUB_TITLE}>Common questions</h2>
          <dl className={cn(HAIRLINE_ROWS, 'mt-5')}>
            {post.faqs.map((f) => (
              <div key={f.question} className="py-5">
                <dt className="text-[1.125rem] font-semibold text-foreground">{f.question}</dt>
                <dd className="mt-1.5 text-ink-muted">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={cn(TINT_PANEL, 'mt-14 space-y-5 p-6 md:p-9')}>
          <h2 className={CARD_TITLE}>Practise this for free</h2>
          <p className="text-ink-muted">
            Prodily teaches product management in 90 lessons with quizzes, flashcards and nine capstones.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={blogSignupHref(post.slug)} className={BUTTON_PRIMARY}>
              Create a free account
            </Link>
            <Link href={`/lessons/${post.lesson}`} className={BUTTON_SECONDARY}>
              Read the matching lesson
            </Link>
          </div>
        </section>

        <section aria-labelledby="sources" className="mt-14">
          <h2 id="sources" className={CARD_TITLE}>Sources</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[1rem] text-foreground">
            {post.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} rel="noopener" className={cn(LINK_TEXT, 'break-words')}>{s.title}</a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.875rem] text-ink-muted">
            Researched and drafted with AI. Spotted a mistake?{' '}
            <Link href="/contact" className={LINK_TEXT}>Tell us</Link>.
          </p>
        </section>

        <section aria-labelledby="more-posts" className="mt-14">
          <h2 id="more-posts" className={CARD_TITLE}>Read next</h2>
          <ul className={cn(HAIRLINE_ROWS, 'mt-4')}>
            {relatedPosts(post, posts).map((p) => (
              <li key={p.slug}>
                <Link
                  href={blogPostPath(p.slug)}
                  className="block py-[1.375rem] font-display text-[1.25rem] font-semibold leading-snug text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  )
}
