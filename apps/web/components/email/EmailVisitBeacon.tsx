'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { apiPost } from '@/lib/api/client'

const EMAIL_ID = /[?&]em=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?![\w-])/i

/** The email id in the address, also when nested and encoded (/login?next=%2Fx%3Fem%3D...). */
function findEmailId(href: string): string | null {
  let value = href
  for (let depth = 0; depth < 3; depth += 1) {
    const match = EMAIL_ID.exec(value)
    if (match) return match[1]
    try {
      value = decodeURIComponent(value)
    } catch {
      return null
    }
  }
  return null
}

/**
 * Reports that a link from one of our emails was opened in a real browser. Must be mounted
 * before the analytics components: effects run in sibling order, so they never see the
 * top-level `em`. A pathname effect, not useSearchParams, so static pages stay static.
 */
export function EmailVisitBeacon() {
  const pathname = usePathname()

  useEffect(() => {
    const id = findEmailId(window.location.href)
    if (!id) return

    const url = new URL(window.location.href)
    if (url.searchParams.has('em')) {
      url.searchParams.delete('em')
      // Keeping Next's history state is safe even before the router has patched replaceState.
      window.history.replaceState(window.history.state, '', url)
      // Then tell the router, or its next refresh would put `em` back.
      window.setTimeout(() => window.history.replaceState(null, '', window.location.href), 0)
    }

    // Not cancelled on navigation: the visit happened. Mail scanners open links too, hence the checks.
    window.setTimeout(() => {
      if (document.visibilityState !== 'visible' || navigator.webdriver === true) return
      void apiPost('/api/email/visit', { id }, { keepalive: true }).catch(() => {})
    }, 2000)
  }, [pathname])

  return null
}
