import type { MetadataRoute } from 'next'
import { BRAND } from '@/lib/brand'
import { STATIC_PAGE_DATES } from '@/config/content'
import { PUBLIC_TESTIMONIALS_ENABLED } from '@/config/testimonials'
import { FRAMEWORK_DETAILS } from '@/config/frameworks'
import { blogPostPath, fetchBlogPosts } from '@/lib/blog'
import { fetchGlossaryData, glossaryTermPath, isIndexableGlossaryTerm } from '@/lib/glossary'
import { fetchCurriculumData } from '@/lib/lesson-loader'
import { createServiceRoleClient } from '@/lib/supabase'
import { getPublicPortfolioSitemapEntries } from '@/lib/portfolio/portfolio-db'

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl).replace(/\/$/, '')

/**
 * Dynamic XML sitemap generation.
 *
 * Includes:
 *  - All public marketing pages with committed lastModified dates
 *  - All 10 detailed framework pages (/frameworks/[slug])
 *  - The comprehensive product management glossary hub (/glossary) and one page per indexable term (/glossary/[slug])
 *  - All 90 public lesson preview pages (/lessons/lesson-001 ... /lessons/lesson-090) with real updatedAt
 *  - The blog and every published post
 *  - Public portfolios (/p/[username]) with at least one public finished capstone, and those public capstone case studies (/p/[username]/capstones/[moduleSlug])
 *
 * Excludes:
 *  - Private portfolios, and public ones with no finished capstone (they still open, they are just nearly empty)
 *  - All authenticated/admin app routes (/dashboard, /settings, /admin, /academy, etc.)
 */
// Rebuilt hourly: a build without the service key must not freeze an empty portfolio list.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const marketingRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(STATIC_PAGE_DATES.home),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/curriculum`,
      lastModified: new Date(STATIC_PAGE_DATES.curriculum),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/frameworks`,
      lastModified: new Date(STATIC_PAGE_DATES.frameworks),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/glossary`,
      lastModified: new Date(STATIC_PAGE_DATES.glossary),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/reading-list`,
      lastModified: new Date(STATIC_PAGE_DATES.readingList),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/faq`,
      lastModified: new Date(STATIC_PAGE_DATES.faq),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    ...(PUBLIC_TESTIMONIALS_ENABLED
      ? [
          {
            url: `${siteUrl}/reviews`,
            lastModified: new Date(STATIC_PAGE_DATES.reviews),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          },
        ]
      : []),
    {
      url: `${siteUrl}/about`,
      lastModified: new Date(STATIC_PAGE_DATES.about),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: new Date(STATIC_PAGE_DATES.contact),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: new Date(STATIC_PAGE_DATES.privacy),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: new Date(STATIC_PAGE_DATES.terms),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ]

  const frameworkRoutes: MetadataRoute.Sitemap = FRAMEWORK_DETAILS.map((fw) => ({
    url: `${siteUrl}/frameworks/${fw.slug}`,
    lastModified: new Date(fw.updatedAt),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  const curriculum = await fetchCurriculumData()
  const lessonRoutes: MetadataRoute.Sitemap = (curriculum?.lessons ?? []).map((lesson) => ({
    url: `${siteUrl}/lessons/${lesson.slug}`,
    lastModified: lesson.updatedAt ? new Date(lesson.updatedAt) : new Date('2026-10-31'),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  let glossaryTerms: Awaited<ReturnType<typeof fetchGlossaryData>> = []
  try {
    glossaryTerms = await fetchGlossaryData()
  } catch (glossaryErr) {
    console.error('[sitemap] Error loading glossary terms:', glossaryErr)
  }
  const glossaryRoutes: MetadataRoute.Sitemap = glossaryTerms
    .filter(isIndexableGlossaryTerm)
    .map((term) => ({
      url: `${siteUrl}${glossaryTermPath(term.slug)}`,
      lastModified: new Date(STATIC_PAGE_DATES.glossary),
      changeFrequency: 'monthly',
      priority: 0.5,
    }))

  const posts = await fetchBlogPosts()
  const blogRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/blog`,
      ...(posts[0] ? { lastModified: new Date(posts[0].publishAt) } : {}),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    ...posts.map((post) => ({
      url: `${siteUrl}${blogPostPath(post.slug)}`,
      lastModified: new Date(post.updatedAt ?? post.publishAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]

  const portfolioRoutes: MetadataRoute.Sitemap = []
  try {
    const supabase = createServiceRoleClient()
    const publicPortfolios = (await getPublicPortfolioSitemapEntries(supabase)).filter((entry) => entry.capstones?.length)
    if (publicPortfolios.length === 0) {
      // The helper returns [] on a failed read too, and this site always has finished work.
      console.error('[sitemap] No public portfolios to list: check SUPABASE_SERVICE_ROLE_KEY and the users and capstone_submissions reads.')
    }
    for (const entry of publicPortfolios) {
      portfolioRoutes.push({
        url: `${siteUrl}/p/${encodeURIComponent(entry.username.toLowerCase())}`,
        lastModified: entry.updatedAt
          ? new Date(entry.updatedAt)
          : entry.createdAt
          ? new Date(entry.createdAt)
          : new Date('2026-10-31'),
        changeFrequency: 'weekly',
        priority: 0.6,
      })

      if (entry.capstones) {
        for (const cap of entry.capstones) {
          portfolioRoutes.push({
            url: `${siteUrl}/p/${encodeURIComponent(entry.username.toLowerCase())}/capstones/${encodeURIComponent(cap.moduleSlug)}`,
            lastModified: new Date(cap.submittedAt),
            changeFrequency: 'monthly',
            priority: 0.5,
          })
        }
      }
    }
  } catch (portfolioErr) {
    console.error('[sitemap] Error generating public portfolio routes:', portfolioErr)
  }

  return [...marketingRoutes, ...frameworkRoutes, ...lessonRoutes, ...glossaryRoutes, ...blogRoutes, ...portfolioRoutes]
}

