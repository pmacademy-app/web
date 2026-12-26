/**
 * What a counted click may say. The page and the destination are turned into fixed page addresses
 * and the label is stripped of numbers and addresses, so no id, handle or token is ever saved.
 */
import { APP_HOSTNAME, MARKETING_ORIGIN } from '@/lib/hosts'
import { countedPage } from '@/lib/page-views'

export type Click = { path: string; target: string; kind: 'link' | 'button' }

/** Signed-in pages counted under their own address. */
const APP_PAGES = new Set([
  '/academy', '/badges', '/capstones', '/dashboard', '/email-verified', '/leaderboard', '/maintenance',
  '/notifications', '/onboarding', '/progress', '/progress/badges', '/progress/capstones',
  '/progress/certificates', '/progress/metrics', '/progress/milestones', '/progress/radar', '/review',
  '/settings', '/signup/complete-consent', '/verified',
])

/** Signed-in pages with an id in the address: the route pattern is counted. First match wins. */
const APP_PATTERNS: Array<[RegExp, string]> = [
  [/^\/academy\/l\/[^/]+$/, '/academy/l/[lesson]'],
  [/^\/academy\/[^/]+\/[^/]+$/, '/academy/[section]/[lesson]'],
  [/^\/capstones\/[^/]+$/, '/capstones/[module]'],
]

/** Pages that show what a learner wrote, so an outside address there can name a person. */
const LEARNER_CONTENT = new Set(['/p', '/verify', '/capstones/[module]'])

/** The page to count, or null for one we do not count (admin, password reset, made up). */
export async function clickPage(address: string): Promise<string | null> {
  const bare = address.split(/[?#]/)[0]
  const path = bare.length > 1 ? bare.replace(/\/$/, '') : bare
  if (APP_PAGES.has(path)) return path
  return APP_PATTERNS.find(([pattern]) => pattern.test(path))?.[1] ?? (await countedPage(path))
}

async function linkTarget(href: string, page: string): Promise<string> {
  if (href.startsWith('#')) return 'to a section of this page'
  if (href.startsWith('mailto:')) return 'to email'
  if (href.startsWith('tel:')) return 'to phone'
  let path = href
  if (!href.startsWith('/') || href.startsWith('//')) {
    let url: URL
    try {
      url = new URL(href)
    } catch {
      return 'to another page'
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'to another page'
    const host = url.hostname.replace(/^www\./, '')
    const own = [APP_HOSTNAME, new URL(MARKETING_ORIGIN).hostname].some((name) => name.replace(/^www\./, '') === host)
    if (!own) return LEARNER_CONTENT.has(page) ? 'to another site' : `to ${url.hostname}`
    path = url.pathname
  }
  return `to ${(await clickPage(path)) ?? 'another page'}`
}

function buttonLabel(text: string): string {
  const label = text.replace(/[\s\p{C}]+/gu, ' ').trim()
  if (!label || label.includes('@')) return 'button without a label'
  return Array.from(label.replace(/\p{N}/gu, '#')).slice(0, 60).join('')
}

/** The click as it may be saved, or null when its page is not one we count. */
export async function normalizeClick({ path, target, kind }: Click): Promise<Click | null> {
  const page = await clickPage(path)
  if (!page) return null
  const what = kind === 'link' ? await linkTarget(target, page) : buttonLabel(target)
  return { path: page, target: Array.from(what).slice(0, 80).join(''), kind }
}
