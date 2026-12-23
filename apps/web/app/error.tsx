'use client'

import { useEffect } from 'react'

import { BUTTON_PRIMARY, EYEBROW, PAGE_TITLE } from '@/components/marketing/styles'
import { reportClientError } from '@/lib/monitoring/client-error-beacon'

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
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5 text-center">
      <p className={EYEBROW}>500</p>
      <h1 className={`${PAGE_TITLE} mt-4 max-w-[18ch]`}>We hit an unexpected issue.</h1>
      <p className="mt-5 max-w-[40ch] text-[1.125rem] leading-relaxed text-ink-muted">Refresh the page or try again in a moment.</p>
      {error.digest && <p className="mt-6 break-all font-mono text-[0.875rem] text-ink-muted">Error ID: {error.digest}</p>}
      <button type="button" onClick={reset} className={`${BUTTON_PRIMARY} mt-8`}>
        Refresh
      </button>
    </div>
  )
}
