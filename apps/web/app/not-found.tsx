import Link from 'next/link'
import type { Metadata } from 'next'

import { BUTTON_PRIMARY, EYEBROW, PAGE_TITLE } from '@/components/marketing/styles'

export const metadata: Metadata = {
  title: 'Page Not Found',
  description: 'This page is not in the curriculum.',
  robots: {
    index: false,
    follow: true,
  },
}

/**
 * 404 page — Sprint 3 error copy verbatim.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-5 pb-16 pt-28 text-center">
      <p className={EYEBROW}>404</p>
      <h1 className={`${PAGE_TITLE} mt-4 max-w-[18ch]`}>This page is not in the curriculum.</h1>
      <p className="mt-5 max-w-[40ch] text-[1.125rem] leading-relaxed text-ink-muted">The link may be outdated, or the page may have moved.</p>
      <Link href="/#curriculum" className={`${BUTTON_PRIMARY} mt-8`}>
        View Curriculum
      </Link>
    </div>
  )
}
