'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X, Coffee } from 'lucide-react'
import { useSessionCta, useSignupHref } from '@/hooks/use-session-cta'
import {
  trackDashboardCTAClick,
  trackHeroCTAClick,
  trackNavLinkClick,
  trackNavLoginClick,
  type NavSurface,
} from '@/lib/analytics'
import { SITE_FONTS } from '@/app/site-fonts'
import { DASHBOARD_HREF, LOGIN_HREF, NAV_LINKS } from '@/config/navigation'
import { BRAND } from '@/lib/brand'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { LaunchBanner } from '@/components/marketing/launch-banner'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_SMALL } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background'

// ─── Logo ─────────────────────────────────────────────────────────────────────

function Logo() {
  return (
    <Link
      href="/"
      aria-label={`${BRAND.fullName} home`}
      className="flex min-h-11 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-sm"
    >
      <BrandLogo variant="mark-prodily" size="sm" priority />
    </Link>
  )
}

// ─── Desktop Nav Link ─────────────────────────────────────────────────────────

function NavLink({ href, label, current }: { href: string; label: string; current: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      onClick={() => trackNavLinkClick(label, href, 'desktop')}
      className={cn(
        'inline-flex min-h-11 items-center rounded-lg text-[0.9375rem] font-medium transition-colors duration-200 hover:text-primary',
        current ? 'font-semibold text-primary' : 'text-ink-body',
        FOCUS_RING,
      )}
    >
      {label}
    </Link>
  )
}

// ─── Session-aware CTA ────────────────────────────────────────────────────────

/**
 * "Create a free account" for visitors, "Go to dashboard" once the session check says the
 * visitor is signed in. Both links sit in the same grid cell and only visibility
 * changes, so the cell is always as wide as the longer label and the header never
 * reflows when the answer arrives. `invisible` also removes the hidden link from the
 * tab order and the accessibility tree.
 */
function SessionCTA({
  authenticated,
  size,
  onNavigate,
}: {
  authenticated: boolean
  size: 'md' | 'lg'
  onNavigate?: () => void
}) {
  const signupHref = useSignupHref()
  const sizing = cn(BUTTON_PRIMARY, size === 'md' ? BUTTON_SMALL : 'w-full')

  return (
    <span className={cn('grid', size === 'lg' && 'w-full')}>
      <Link
        href={signupHref}
        aria-hidden={authenticated || undefined}
        tabIndex={authenticated ? -1 : undefined}
        onClick={() => {
          trackHeroCTAClick('nav')
          onNavigate?.()
        }}
        className={cn(sizing, '[grid-area:1/1]', authenticated && 'invisible')}
      >
        <span>Create a free account</span>
      </Link>
      <Link
        href={DASHBOARD_HREF}
        aria-hidden={!authenticated || undefined}
        tabIndex={authenticated ? undefined : -1}
        onClick={() => {
          trackDashboardCTAClick('nav')
          onNavigate?.()
        }}
        className={cn(sizing, '[grid-area:1/1]', !authenticated && 'invisible')}
      >
        <span>Go to dashboard</span>
      </Link>
    </span>
  )
}

/** Quiet sign-in link for returning learners (P0-6). */
function LoginLink({
  surface,
  hidden,
  onNavigate,
  className,
}: {
  surface: NavSurface
  hidden: boolean
  onNavigate?: () => void
  className?: string
}) {
  return (
    <Link
      href={LOGIN_HREF}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      onClick={() => {
        trackNavLoginClick(surface)
        onNavigate?.()
      }}
      className={cn(className, hidden && 'invisible')}
    >
      Log in
    </Link>
  )
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

/**
 * Marketing site top navigation.
 * A white rounded bar, 68px desktop / 60px phone, absolutely positioned over the top of
 * the page (32px / 16px down), so it sits inside the sky or tint frame that opens each
 * page (components/marketing/site/page-parts.tsx). It scrolls away with the page.
 * Signed-in visitors see "Go to dashboard" in place of signup, and no "Log in".
 */
export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const pathname = usePathname()
  const { authenticated } = useSessionCta()

  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)

  const closeMenu = () => setMenuOpen(false)

  // Modal focus handling: move focus into the sheet when it opens, and hand it back to
  // the menu toggle when it closes (Escape, overlay, close button or a link).
  useEffect(() => {
    if (!menuOpen) return
    closeButtonRef.current?.focus()
    const trigger = menuButtonRef.current
    return () => {
      trigger?.focus()
    }
  }, [menuOpen])

  // Lock page scroll behind the open sheet so the page does not scroll under a finger
  // dragging inside the menu. Restores whatever overflow value was there before.
  useEffect(() => {
    if (!menuOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [menuOpen])

  // Focus containment: Escape closes, Tab and Shift+Tab wrap inside the sheet, and the
  // page behind it (main content and site footer) is made inert so neither pointer nor
  // assistive tech can reach it while the modal is open.
  useEffect(() => {
    if (!menuOpen) return

    const background = [
      document.querySelector<HTMLElement>('#main-content'),
      document.querySelector<HTMLElement>('footer[aria-label="Site footer"]'),
    ].filter((el): el is HTMLElement => el !== null && !el.inert)
    background.forEach((el) => {
      el.inert = true
    })

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        return
      }
      if (e.key !== 'Tab') return
      const sheet = sheetRef.current
      if (!sheet) return
      const focusable = Array.from(
        sheet.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      const inside = active instanceof Node && sheet.contains(active)
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      background.forEach((el) => {
        el.inert = false
      })
    }
  }, [menuOpen])

  // The sheet is mobile only. If the viewport grows past lg while it is open, close it so
  // the scroll lock and inert background never linger on desktop.
  useEffect(() => {
    if (!menuOpen) return
    // The toggle is lg:hidden, so the sheet can only open below lg; listening for the
    // change is enough.
    const mql = window.matchMedia('(min-width: 1024px)')
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false)
    }
    mql.addEventListener('change', handleChange)
    return () => mql.removeEventListener('change', handleChange)
  }, [menuOpen])

  return (
    <>
      <LaunchBanner />
      {/* top follows the Product Hunt launch bar (0 when it is not showing). */}
      <header
        role="banner"
        className="absolute inset-x-0 top-[var(--launch-banner-h,0px)] z-[50] px-4 pt-4 md:px-8 md:pt-8"
      >
        <div className="mx-auto flex h-[3.75rem] max-w-[1200px] items-center justify-between gap-4 rounded-[0.9375rem] bg-surface pl-4 pr-1.5 text-foreground md:h-[4.25rem] md:rounded-[1.125rem] md:pl-[1.375rem] md:pr-3">
          <Logo />

          {/* Desktop Navigation */}
          <nav aria-label="Main" className="hidden items-center gap-6 lg:flex xl:gap-[2.125rem]">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                label={link.label}
                current={pathname === link.href || (pathname?.startsWith(`${link.href}/`) ?? false)}
              />
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden items-center gap-[1.375rem] lg:flex">
            <LoginLink
              surface="desktop"
              hidden={authenticated}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg text-[0.9375rem] font-medium text-ink-body',
                'transition-colors duration-200 hover:text-primary',
                FOCUS_RING,
              )}
            />
            <SessionCTA authenticated={authenticated} size="md" />
          </div>

          {/* Mobile Menu Toggle */}
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={cn(
              'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl px-2.5 text-[0.9375rem] font-semibold lg:hidden',
              'transition-colors duration-200 hover:bg-surface-muted',
              FOCUS_RING,
            )}
          >
            Menu
          </button>
        </div>
      </header>

      {/* Mobile Menu Sheet */}
      <Dialog open={menuOpen} onOpenChange={(open) => !open && closeMenu()}>
        <DialogContent
          id="mobile-menu"
          side="right"
          showCloseButton={false}
          className={cn(
            SITE_FONTS,
            'lg:hidden w-[min(22rem,88vw)] bg-surface border-l border-border flex flex-col gap-0 pt-20 pb-8 px-6 overflow-y-auto overscroll-contain',
          )}
        >
          <DialogTitle className="sr-only">Navigation menu</DialogTitle>
          <DialogDescription className="sr-only">Site navigation and links</DialogDescription>
          {/* Close */}
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close menu"
            onClick={closeMenu}
            className="
              absolute top-3 right-3
              w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-sm
              text-foreground hover:bg-surface-muted
              transition-colors duration-[120ms]
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus
            "
          >
            <X size={20} aria-hidden="true" />
          </button>

              {/* Nav links */}
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1 mb-8">
                {NAV_LINKS.map((link, index) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => {
                      trackNavLinkClick(link.label, link.href, 'mobile')
                      closeMenu()
                    }}
                    style={{ animationDelay: `${80 + index * 35}ms` }}
                    className={cn(
                      'flex min-h-[3.25rem] items-center rounded-xl px-3 text-[1rem] font-medium text-foreground',
                      'transition-colors duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                      'animate-in fade-in slide-in-from-right-3 duration-300 ease-out-quint fill-mode-both motion-reduce:animate-none',
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              {/* Support, sign in & CTA */}
              <div className="mt-auto flex flex-col gap-2.5">
                <SocialLinks className="justify-center gap-2.5 [&_a]:size-11 [&_a]:rounded-xl [&_a]:text-ink-body" />
                <a
                  href="https://buymeacoffee.com/prodily"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeMenu}
                  className="
                    w-full inline-flex items-center justify-center gap-2 min-h-11 px-4
                    rounded-[0.875rem] text-[0.9375rem] font-medium text-ink-muted
                    hover:bg-surface-muted
                    transition-colors duration-200
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus
                  "
                >
                  <Coffee size={15} aria-hidden="true" />
                  <span>Buy Me a Coffee</span>
                </a>

                {!authenticated && (
                  <LoginLink
                    surface="mobile"
                    hidden={false}
                    onNavigate={closeMenu}
                    className={cn(BUTTON_SECONDARY, 'w-full')}
                  />
                )}

                <SessionCTA authenticated={authenticated} size="lg" onNavigate={closeMenu} />
              </div>
            </DialogContent>
          </Dialog>
    </>
  )
}
