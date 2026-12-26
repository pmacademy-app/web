'use client'

import { useEffect } from 'react'

import { apiPost } from '@/lib/api/client'
import type { Click } from '@/lib/clicks'

const CLICKABLE = 'a[href], button, [role="button"], summary, input[type="submit"], input[type="button"]'

/** A link's address without its query or hash, so a token never leaves the page. */
function destination(anchor: HTMLAnchorElement): string {
  const url = new URL(anchor.href, window.location.href)
  if (url.protocol === 'mailto:' || url.protocol === 'tel:') return url.protocol
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return url.protocol
  if (url.origin !== window.location.origin) return url.origin + url.pathname
  return url.hash && url.pathname === window.location.pathname ? '#' : url.pathname
}

function label(element: Element): string {
  return (
    element.getAttribute('data-track') ||
    element.getAttribute('aria-label') ||
    (element instanceof HTMLInputElement ? element.value : (element as HTMLElement).innerText ?? element.textContent) ||
    ''
  )
}

/**
 * Counts clicks on buttons and links: no cookie, nothing stored in the browser, no visitor id.
 * `data-track` names a button whose text is someone's own; `data-no-track` leaves an area out.
 */
export function ClickCounter() {
  useEffect(() => {
    let queue: Click[] = []
    const flush = () => {
      if (queue.length === 0) return
      const clicks = queue
      queue = []
      void apiPost('/api/clicks', { clicks }, { keepalive: true }).catch(() => {})
    }
    const onClick = (event: MouseEvent) => {
      if (!event.isTrusted || navigator.webdriver === true || !(event.target instanceof Element)) return
      const element = event.target.closest(CLICKABLE)
      if (!element || element.closest('[data-no-track]')) return
      const link = element instanceof HTMLAnchorElement
      // Any button but the main one: only the middle one opens a link, in a new tab.
      if (event.type === 'auxclick' && (!link || event.button !== 1)) return
      queue.push({
        path: window.location.pathname.slice(0, 200),
        target: (link ? destination(element) : label(element)).slice(0, 200),
        kind: link ? 'link' : 'button',
      })
      if (queue.length >= 20) flush()
    }
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    // Each send is a server call and a database write; leaving the page sends the rest at once.
    const timer = window.setInterval(flush, 30_000)
    // Capture, so the label is read before the click changes it.
    document.addEventListener('click', onClick, { capture: true, passive: true })
    document.addEventListener('auxclick', onClick, { capture: true, passive: true })
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('click', onClick, { capture: true })
      document.removeEventListener('auxclick', onClick, { capture: true })
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  return null
}
