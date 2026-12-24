import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, CARD, CARD_INTERACTIVE } from '@/components/marketing/styles'
import MarkdownRenderer from '@/components/ui/MarkdownRenderer'
import { BRAND } from '@/lib/brand'
import { blogPostPath, blogSignupHref, fetchBlogPosts, formatPostDate, readingMinutes, relatedPosts } from '@/lib/blog'
import { getBlogPostingSchema, getBreadcrumbSchema, getFAQPageSchema } from '@/lib/schema'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import { cn } from '@/lib/utils'

// A scheduled post is a 404 until its publishAt time. This is how long that answer is kept.
export const revalidate = 300

interface PageProps {
  params: Promise<{ slug: string }>
}

const ARTICLE = cn(
  'text-body-lg leading-[1.75] text-foreground/90',
  '[&_p]:my-5 [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:text-[1.625rem] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-tight [&_h2]:text-foreground',
  '[&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-foreground',
  '[&_ul]:my-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ol]:my-5 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6',
  '[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
  '[&_blockquote]:my-6 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-5',
  '[&_table]:my-6 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:text-body',
  '[&_th]:border [&_th]:border-border [&_th]:bg-surface-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold',
  '[&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_pre]:whitespace-pre-wrap'
)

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
  const image = `${siteUrl}${BRAND.assets.ogImage}`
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
    <article className="container mx-auto max-w-3xl px-5 pb-20 pt-24 lg:px-8 lg:pb-28 lg:pt-32">
      {schemas.map((schema) => (
        <script key={schema['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      ))}

      <nav aria-label="Breadcrumb" className="text-body-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-primary hover:underline">Home</Link>
          </li>
          <li aria-hidden="true"><ChevronRight size={12} /></li>
          <li>
            <Link href="/blog" className="hover:text-primary hover:underline">Blog</Link>
          </li>
        </ol>
      </nav>

      <header className="mt-8 space-y-5">
        <p className="text-body-sm font-semibold text-primary">{post.category}</p>
        <h1 className="text-4xl font-semibold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-5xl">{post.title}</h1>
        <p className="text-body-sm text-ink-muted">
          By{' '}
          <a
            href="https://adityagangwani.me"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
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
        <p className="rounded-xl border border-border bg-surface p-5 text-body-lg leading-relaxed text-foreground sm:p-6">
          {post.answer}
        </p>
      </header>

      <MarkdownRenderer content={post.body} className={cn(ARTICLE, 'mt-10')} />

      <section aria-labelledby="faq" className="mt-14">
        <h2 id="faq" className="text-[1.625rem] font-semibold tracking-tight text-foreground">Common questions</h2>
        <dl className="mt-6 space-y-6">
          {post.faqs.map((f) => (
            <div key={f.question}>
              <dt className="text-body-lg font-semibold text-foreground">{f.question}</dt>
              <dd className="mt-2 text-body-lg leading-relaxed text-foreground/90">{f.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={cn(CARD, 'mt-14 space-y-4 p-6 sm:p-8')}>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Practise this for free</h2>
        <p className="text-body leading-relaxed text-ink-muted">
          Prodily teaches product management in 90 short lessons with quizzes, flashcards and portfolio projects.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={blogSignupHref(post.slug)} className={BUTTON_PRIMARY}>
            Start learning free
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href={`/lessons/${post.lesson}`} className={BUTTON_SECONDARY}>
            Read the matching lesson
          </Link>
        </div>
      </section>

      <section aria-labelledby="sources" className="mt-14">
        <h2 id="sources" className="text-xl font-semibold tracking-tight text-foreground">Sources</h2>
        <ul className="mt-4 list-disc space-y-2 pl-6 text-body text-foreground/90">
          {post.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} rel="noopener" className="break-words text-primary underline underline-offset-4">{s.title}</a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-body-sm text-ink-muted">
          Researched and drafted with AI, then checked against the sources above. Spotted a mistake?{' '}
          <Link href="/contact" className="text-primary underline underline-offset-4">Tell us</Link>.
        </p>
      </section>

      <section aria-labelledby="more-posts" className="mt-14">
        <h2 id="more-posts" className="text-xl font-semibold tracking-tight text-foreground">Read next</h2>
        <ul className="mt-4 space-y-3">
          {relatedPosts(post, posts).map((p) => (
            <li key={p.slug}>
              <Link href={blogPostPath(p.slug)} className={cn(CARD, CARD_INTERACTIVE, 'block p-5')}>
                <span className="font-semibold text-foreground">{p.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
