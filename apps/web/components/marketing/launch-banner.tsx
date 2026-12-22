import { useEffect, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiGet } from '@/lib/api/client'
import {
  LAUNCH_BANNER_HEIGHT_VAR,
  PRODUCT_HUNT_BANNER_DISMISS_KEY,
  PRODUCT_HUNT_LAUNCH_URL,
} from '@/lib/launch/product-hunt-launch'

/**
 * Slim top bar for the Product Hunt launch.
 *
 * Rendered from the marketing Navbar, which is already a client component, so this file
 * deliberately has no "use client" line of its own (the repo caps those files). The
 * marketing pages are statically built, so the decision comes from /api/launch-banner
 * after mount: it is on from the launch start until an admin turns the
 * PRODUCT_HUNT_BANNER_ENABLED flag off. While visible it sets a CSS variable that the
 * navbar and the marketing layout use to move down by the bar's height.
 */
export function LaunchBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let dismissed = false
    try {
      dismissed = window.localStorage.getItem(PRODUCT_HUNT_BANNER_DISMISS_KEY) === '1'
    } catch {
      // Storage can be blocked. Treat that as not dismissed.
    }
    if (dismissed) return

    let cancelled = false
    void apiGet<{ visible?: boolean }>('/api/launch-banner').then((res) => {
      if (!cancelled && res.ok && res.data.visible === true) setVisible(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!visible) return
    const root = document.documentElement
    root.style.setProperty(LAUNCH_BANNER_HEIGHT_VAR, '2.75rem')
    return () => {
      root.style.removeProperty(LAUNCH_BANNER_HEIGHT_VAR)
    }
  }, [visible])

  if (!visible) return null

  const dismiss = () => {
    setVisible(false)
    try {
      window.localStorage.setItem(PRODUCT_HUNT_BANNER_DISMISS_KEY, '1')
    } catch {
      // Not persisting is fine: the bar is gone for this visit.
    }
  }

  return (
    <div
      role="region"
      aria-label="Product Hunt launch"
      className="fixed inset-x-0 top-0 z-[60] h-11 bg-primary text-primary-foreground"
    >
      <div className="mx-auto flex h-full max-w-[1120px] items-center justify-center gap-2 pl-5 pr-2 lg:px-8">
        <p className="min-w-0 truncate text-body-sm font-medium">
          <span className="sm:hidden">We are live on Product Hunt.</span>
          <span className="hidden sm:inline">We are live on Product Hunt. Come and say hello.</span>
        </p>
        <a
          href={PRODUCT_HUNT_LAUNCH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-foreground px-3 py-1 text-body-sm font-semibold text-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
        >
          See the launch
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Dismiss Product Hunt banner"
          onClick={dismiss}
          className="shrink-0 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
        >
          <X size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
