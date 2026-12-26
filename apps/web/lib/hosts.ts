import { BRAND } from '@/lib/brand'

/**
 * Two addresses, one app.
 *
 *   prodily.app            the main site: landing and marketing pages, public lessons,
 *                          public portfolios (/p/*), certificate verification, SEO files
 *   dashboard.prodily.app  the learner app: dashboard, academy, progress, settings,
 *                          onboarding, and the sign-in pages
 *
 * Everything here is behind HOST_SPLIT_ENABLED. While it is false the app behaves
 * exactly as it always has: every helper returns the single site origin and every
 * href stays relative. Switch-over is flipping it to true (and back, to roll back).
 * The /api routes keep working on both addresses either way, so cron jobs, the admin
 * console and the mobile app need no change on the day.
 *
 * Plan and owner checklist: docs/ops/dashboard-subdomain-plan.md.
 */
export const HOST_SPLIT_ENABLED = true

export const APP_HOSTNAME = 'dashboard.prodily.app'

/**
 * Domain for the readable signed-in hint once split, so prodily.app can show "Go to
 * dashboard" for a learner who signed in on the dashboard. Only the hint uses it: the
 * session cookies stay host-only (see lib/auth/session-handoff.ts for why).
 */
export const SHARED_HINT_COOKIE_DOMAIN = '.prodily.app'

/** The hint cookie's domain: shared only when split, and only in production. */
export function hintCookieDomain(options?: HostOptions): string | undefined {
  return (options?.split ?? HOST_SPLIT_ENABLED) && process.env.NODE_ENV === 'production'
    ? SHARED_HINT_COOKIE_DOMAIN
    : undefined
}
const APP_SPLIT_ORIGIN = `https://${APP_HOSTNAME}`

function originOf(url: string): string {
  try {
    return new URL(url).origin
  } catch {
    return 'https://prodily.app'
  }
}

/** The main site's origin, e.g. https://prodily.app. */
export const MARKETING_ORIGIN = originOf(process.env.NEXT_PUBLIC_SITE_URL || BRAND.siteUrl)

export interface HostOptions {
  /** Overrides HOST_SPLIT_ENABLED; tests use it to exercise both modes. */
  split?: boolean
}

function splitOn(options?: HostOptions): boolean {
  return options?.split ?? HOST_SPLIT_ENABLED
}

/** The learner app's origin: the dashboard address once split, the site otherwise. */
export function appOrigin(options?: HostOptions): string {
  return splitOn(options) ? APP_SPLIT_ORIGIN : MARKETING_ORIGIN
}

function withPath(origin: string, path: string): string {
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

/** Absolute URL into the learner app (emails, auth callbacks, redirects). */
export function appUrl(path: string, options?: HostOptions): string {
  return withPath(appOrigin(options), path)
}

/** Absolute URL on the main site (public portfolio, verify, landing, SEO). */
export function marketingUrl(path: string): string {
  return withPath(MARKETING_ORIGIN, path)
}

/**
 * A link from a main-site page into the app (Log in, Sign up, Go to dashboard).
 * Absolute to the dashboard address while split; relative when switched off (rollback).
 */
export function appHref(path: string, options?: HostOptions): string {
  return splitOn(options) ? appUrl(path, options) : path
}

/** A link from an app page back to the main site (logo, Back to home, legal pages). */
export function marketingHref(path: string, options?: HostOptions): string {
  return splitOn(options) ? marketingUrl(path) : path
}

export type PathOwner = 'app' | 'marketing' | 'shared'

const APP_PREFIXES = [
  '/dashboard',
  '/academy',
  '/badges',
  '/capstones',
  '/leaderboard',
  '/notifications',
  '/progress',
  '/review',
  '/settings',
  '/onboarding',
  '/login',
  '/signup',
  '/reset-password',
  '/verified',
  '/email-verified',
]

const MARKETING_PREFIXES = [
  '/about',
  '/blog',
  '/contact',
  '/curriculum',
  '/faq',
  '/frameworks',
  '/glossary',
  '/learners',
  '/lessons',
  '/privacy',
  '/reading-list',
  '/reviews',
  '/terms',
  '/waitlist',
  '/p',
  '/verify',
  '/llms.txt',
  '/sitemap.xml',
]

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/**
 * Which address a page belongs on. `shared` paths (APIs, Next assets, robots,
 * manifest, maintenance) are served on both and never redirected.
 */
export function pathOwner(pathname: string): PathOwner {
  if (pathname === '/') return 'marketing'
  if (APP_PREFIXES.some((p) => matchesPrefix(pathname, p))) return 'app'
  if (MARKETING_PREFIXES.some((p) => matchesPrefix(pathname, p))) return 'marketing'
  return 'shared'
}

function hostnameOf(host: string | null | undefined): string {
  return (host || '').split(':')[0].toLowerCase()
}

export function isAppHost(host: string | null | undefined): boolean {
  return hostnameOf(host) === APP_HOSTNAME
}

export function isMarketingHost(host: string | null | undefined): boolean {
  return hostnameOf(host) === new URL(MARKETING_ORIGIN).hostname
}

/**
 * Origins a same-site browser request may come from (CSRF and consent checks).
 * The dashboard address is trusted even before switch-over, so it can be tested as
 * soon as the domain is connected.
 */
export function trustedOrigins(): string[] {
  return MARKETING_ORIGIN === APP_SPLIT_ORIGIN ? [MARKETING_ORIGIN] : [MARKETING_ORIGIN, APP_SPLIT_ORIGIN]
}
