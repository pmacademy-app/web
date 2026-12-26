'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { apiPost } from '@/lib/api/client'

const PUBLIC_PAGE =
  /^\/(?:$|(?:about|blog|contact|curriculum|faq|frameworks|glossary|learners|lessons|login|p|privacy|reading-list|reviews|signup|terms|verify|waitlist)(?:\/|$))/

/** Only the first page of a visit has a referrer; the rest were opened from Prodily itself. */
let arrived = false

function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

/** Counts a view of a public page: no cookie, nothing stored in the browser, no visitor id. */
export function PageViewCounter() {
  const pathname = usePathname()

  useEffect(() => {
    // Read now: another effect or a click may change the address before the view is sent.
    const referrerHost = arrived ? window.location.hostname : hostOf(document.referrer)
    const utmSource = new URLSearchParams(window.location.search).get('utm_source')?.slice(0, 64) ?? ''
    arrived = true
    if (!PUBLIC_PAGE.test(pathname)) return

    // A page left within a second was not viewed; a hidden one is a preload or a background tab.
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible' || navigator.webdriver === true) return
      void apiPost('/api/page-view', { path: pathname, referrerHost, utmSource }, { keepalive: true }).catch(() => {})
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return null
}
