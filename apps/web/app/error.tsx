'use client'

import Link from 'next/link'
import { useEffect } from 'react'

import { SITE_FONTS_LAZY } from '@/app/site-fonts-lazy'
import { BrandMarkProdily } from '@/components/brand/BrandLogo'
import { SkyFrame } from '@/components/marketing/site/page-parts'
import { BUTTON_WHITE, PAGE_TITLE, SECTION_LEAD } from '@/components/marketing/styles'
import { reportClientError } from '@/lib/monitoring/client-error-beacon'
import { cn } from '@/lib/utils'

/**
 * Root segment error boundary. It renders *inside* the root layout, so it must
 * not emit its own document shell — a nested html/body pair breaks
 * hydration (F-COR-5). The document-shell version lives in
 * `app/global-error.tsx`, which only runs when the root layout itself fails.
 *
 * Route groups carry their own boundaries (`app/(app)/error.tsx`); this one catches
 * everything outside them.
 */
export default function RootSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[RootSegmentError Boundary] Logged:', error)
    reportClientError(error, 'root')
  }, [error])

  return (
    <main className={cn(SITE_FONTS_LAZY, 'bg-background py-2 md:py-4')}>
      <SkyFrame className="flex min-h-[calc(100dvh-1rem)] flex-col items-center px-5 pb-16 pt-4 text-center md:min-h-[calc(100dvh-2rem)]">
        <Link href="/" aria-label="Prodily home" className="rounded-[1.125rem] bg-surface px-[1.375rem] py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
          <BrandMarkProdily size="sm" />
        </Link>
        <div className="pt-24 md:pt-28">
          <h1 className={cn(PAGE_TITLE, 'mx-auto max-w-[12em] text-surface')}>We hit an unexpected issue.</h1>
          <p className={cn(SECTION_LEAD, 'mx-auto mt-[1.375rem] text-sky-ink')}>Refresh the page or try again in a moment.</p>
          {error.digest && <p className="mt-6 break-all font-mono text-[0.875rem] text-sky-ink">Error ID: {error.digest}</p>}
          <button type="button" onClick={reset} className={cn(BUTTON_WHITE, 'mt-8')}>
            Refresh
          </button>
        </div>
      </SkyFrame>
    </main>
  )
}
