/**
 * Which public page was viewed and where the visitor came from. Every view is turned into one of
 * a fixed set of page addresses and sources before it is counted, so nobody can fill the table
 * with made-up pages and nothing about the visitor is kept.
 */
import { FRAMEWORK_DETAILS } from '@/config/frameworks'
import { fetchBlogPosts } from '@/lib/blog'
import { LESSON_SLUGS } from '@/lib/curriculum/lesson-slugs.generated'
import { fetchGlossaryData } from '@/lib/glossary'
import { APP_HOSTNAME, MARKETING_ORIGIN } from '@/lib/hosts'

const PAGES = new Set([
  '/', '/about', '/blog', '/contact', '/curriculum', '/faq', '/frameworks', '/glossary',
  '/learners', '/login', '/privacy', '/reading-list', '/reviews', '/signup', '/terms', '/waitlist',
])

/** Blog posts, read at most once a minute so made-up addresses cannot keep the folder busy. */
let posts: Promise<Set<string>> | undefined
let postsReadAt = 0

async function isPost(slug: string): Promise<boolean> {
  if (!posts || Date.now() - postsReadAt > 60_000) {
    postsReadAt = Date.now()
    posts = fetchBlogPosts().then((all) => new Set(all.map((post) => post.slug)))
  }
  return (await posts).has(slug)
}

/** The page to count a view for, or null when it is not a public page we have. */
export async function countedPage(pathname: string): Promise<string | null> {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  if (PAGES.has(path)) return path
  const [, section, slug, ...rest] = path.split('/')
  if (!slug) return null
  // One line each for all learner portfolios and all certificate checks: these name a person.
  if (section === 'p') return '/p'
  if (section === 'verify') return '/verify'
  if (rest.length > 0) return null
  const known =
    section === 'blog'
      ? await isPost(slug)
      : section === 'lessons'
        ? Object.values(LESSON_SLUGS).includes(slug)
        : section === 'frameworks'
          ? FRAMEWORK_DETAILS.some((framework) => framework.slug === slug)
          : section === 'glossary' && (await fetchGlossaryData()).some((term) => term.slug === slug)
  return known ? path : null
}

const SOURCES: Array<[source: string, names: RegExp]> = [
  // First two before google: gemini.google.com and mail.google.com are not search.
  ['ai_assistant', /chatgpt|openai|claude|perplexity|gemini|copilot/],
  ['email', /^email$|(^|\.)mail\.|brevo|resend/],
  ['google', /(^|\.)google\b/],
  ['bing', /(^|\.)bing\b/],
  ['linkedin', /linkedin|^lnkd\.in$/],
  ['instagram', /instagram/],
  ['youtube', /youtube|^youtu\.be$/],
  ['reddit', /reddit/],
  ['whatsapp', /whatsapp|^wa\.me$/],
  ['x', /^(t\.co|x|x\.com|twitter)$|(^|\.)twitter\.com$/],
  ['facebook', /facebook/],
  ['github', /github/],
  ['product_hunt', /producthunt|product_hunt/],
  ['search_other', /duckduckgo|yahoo|ecosia|brave|yandex/],
]

/** A link's own utm_source says more than the site it was clicked on. */
export function viewSource(referrerHost: string, utmSource: string): { source: string; landing: boolean } {
  const host = referrerHost.toLowerCase()
  if (host === APP_HOSTNAME || host === new URL(MARKETING_ORIGIN).hostname) return { source: 'prodily', landing: false }
  const label = utmSource.toLowerCase() || host
  if (!label) return { source: 'direct', landing: true }
  return { source: SOURCES.find(([, names]) => names.test(label))?.[0] ?? 'other', landing: true }
}
