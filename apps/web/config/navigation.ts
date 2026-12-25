/**
 * Navigation and footer link definitions. The only place public chrome links are defined.
 *
 * Header: the flagship destinations only. Contact and FAQ live in the footer.
 * Footer: FOOTER_LINK_GROUPS are the four columns plus the legal row (heading 'Legal');
 * FOOTER_LINK_ROWS are the framework and blog rows under them. Blog and framework links
 * must be real slugs (content/blog, config/frameworks.ts).
 * Links into the signed-in app go through appHref: a signed-out visitor lands on sign-in.
 */

import type { NavLink, FooterLinkGroup } from '@/types'
import { PUBLIC_TESTIMONIALS_ENABLED } from '@/config/testimonials'
import { appHref } from '@/lib/hosts'
import { BRAND } from '@/lib/brand'

export const NAV_LINKS: NavLink[] = [
  { label: 'Curriculum', href: '/curriculum' },
  { label: 'Portfolio', href: '/#portfolio' },
  { label: 'Frameworks', href: '/frameworks' },
  { label: 'Blog', href: '/blog' },
  { label: 'About', href: '/about' },
]

/** Sign-in route for returning learners (app/(auth)/login). */
export const LOGIN_HREF = appHref('/login')

/** Where a signed-in visitor goes instead of signup. */
export const DASHBOARD_HREF = appHref('/dashboard')

export const FOOTER_LINK_GROUPS: FooterLinkGroup[] = [
  {
    heading: 'Product',
    links: [
      { label: 'Curriculum', href: '/curriculum' },
      { label: 'Sample lesson', href: '/lessons/lesson-001' },
      { label: 'Capstones', href: appHref('/capstones') },
      { label: 'Public portfolio', href: '/#portfolio' },
      { label: 'PM Fellow', href: '/#fellow' },
      { label: 'Certificate', href: appHref('/progress/certificates') },
    ],
  },
  {
    heading: 'Practice',
    links: [
      { label: 'Dashboard', href: DASHBOARD_HREF },
      { label: 'Flashcard review', href: appHref('/review') },
      { label: 'Skill radar', href: appHref('/progress/radar') },
      { label: 'Badges', href: appHref('/badges') },
      { label: 'Leaderboard', href: appHref('/leaderboard') },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Frameworks', href: '/frameworks' },
      { label: 'Glossary', href: '/glossary' },
      { label: 'Blog', href: '/blog' },
      { label: 'FAQ', href: '/faq' },
      ...(PUBLIC_TESTIMONIALS_ENABLED ? [{ label: 'Reviews', href: '/reviews' }] : []),
      { label: 'Support the mission', href: BRAND.social.buyMeACoffee },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
      { label: 'Delete your data', href: appHref('/settings?tab=danger-zone') },
    ],
  },
]

export const FOOTER_LINK_ROWS: (FooterLinkGroup & { all: { label: string; href: string } })[] = [
  {
    heading: 'Frameworks, explained',
    links: [
      { label: 'RICE', href: '/frameworks/rice' },
      { label: 'MoSCoW', href: '/frameworks/moscow' },
      { label: 'Kano', href: '/frameworks/kano-model' },
      { label: 'Jobs to Be Done', href: '/frameworks/jobs-to-be-done' },
      { label: 'North Star', href: '/frameworks/north-star-metric' },
      { label: 'HEART', href: '/frameworks/heart-framework' },
      { label: 'AARRR', href: '/frameworks/aarrr-pirate-metrics' },
      { label: 'OKRs', href: '/frameworks/okrs' },
    ],
    all: { label: 'All frameworks', href: '/frameworks' },
  },
  {
    heading: 'From the blog',
    links: [
      { label: 'Interview questions for freshers', href: '/blog/product-manager-interview-questions-freshers' },
      { label: 'One-page PRD template', href: '/blog/prd-template-with-example' },
      { label: 'Product sense questions', href: '/blog/product-sense-interview-questions' },
      { label: 'Portfolio with no experience', href: '/blog/product-manager-portfolio-no-experience' },
    ],
    all: { label: 'All posts', href: '/blog' },
  },
]
