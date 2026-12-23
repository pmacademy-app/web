'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, Coffee } from 'lucide-react'
import { useScrolled } from '@/hooks/use-scrolled'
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
import { LaunchBanner } from '@/components/marketing/launch-banner'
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
      className="flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-sm"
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
        'group relative inline-flex min-h-11 items-center rounded-lg px-3 text-[0.9375rem] font-semibold transition-colors duration-200',
        current ? 'text-foreground' : 'text-foreground/75 hover:text-foreground',
        FOCUS_RING,
      )}
    >
      {label}
      {/* Underline: on for the current page, grows from the left on hover. Transform only. */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-3 bottom-1.5 h-[3px] origin-left rounded-full bg-primary transition-transform duration-300 ease-out-quint motion-reduce:transition-none',
          current ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
        )}
      />
    </Link>
  )
}

// ─── Session-aware CTA ────────────────────────────────────────────────────────

const CTA_BASE = cn(
  'group inline-flex items-center justify-center gap-1.5 font-bold rounded-[0.875rem] whitespace-nowrap',
  'bg-foreground text-background hover:bg-foreground/90',
  'active:scale-[0.97]',
  'transition-[background-color,transform] duration-200 ease-out-quint',
  'motion-reduce:transition-colors motion-reduce:active:scale-100',
  FOCUS_RING,
)

/**
 * "Start learning free" for visitors, "Go to dashboard" once the session check says the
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
  const sizing = size === 'md' ? 'min-h-11 px-5 text-[0.9375rem]' : 'min-h-[3.25rem] px-5 text-[1rem] w-full'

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
        className={cn(CTA_BASE, sizing, '[grid-area:1/1]', authenticated && 'invisible')}
      >
        <span>Start learning free</span>
      </Link>
      <Link
        href={DASHBOARD_HREF}
        aria-hidden={!authenticated || undefined}
        tabIndex={authenticated ? undefined : -1}
        onClick={() => {
          trackDashboardCTAClick('nav')
          onNavigate?.()
        }}
        className={cn(CTA_BASE, sizing, '[grid-area:1/1]', !authenticated && 'invisible')}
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
 * Fixed top, height 72px desktop / 64px mobile. A white bar with rounded lower corners;
 * at the top of the homepage it is transparent, so it reads as part of the hero card.
 * Signed-in visitors see "Go to dashboard" in place of signup, and no "Log in".
 */
export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const pathname = usePathname()
  const isScrolled = useScrolled(16)
  const solid = isScrolled || pathname !== '/'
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
      <header
        role="banner"
        className={cn(
          // top follows the Product Hunt launch bar (0 when it is not showing).
          'fixed top-[var(--launch-banner-h,0px)] left-0 right-0 z-[50]',
          'animate-in fade-in slide-in-from-top-2 duration-200 fill-mode-both motion-reduce:animate-none',
          'h-16 lg:h-[72px]',
          'rounded-b-[1.25rem] border-b transition-[background-color,border-color,translate] duration-300 ease-out-quint sm:rounded-b-[1.75rem] motion-reduce:transition-none',
          solid ? 'border-border bg-surface' : 'translate-y-2 border-transparent bg-transparent sm:translate-y-3',
        )}
      >
        <div className="max-w-[1200px] mx-auto px-5 lg:px-6 h-full flex items-center justify-between gap-6">
          <Logo />

          {/* Desktop Navigation */}
          <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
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
          <div className="hidden lg:flex items-center gap-2">
            <LoginLink
              surface="desktop"
              hidden={authenticated}
              className={cn(
                'inline-flex items-center min-h-11 px-3 rounded-lg text-[0.9375rem] font-semibold text-foreground/75',
                'hover:text-foreground transition-colors duration-200',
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
            className="
              lg:hidden flex items-center justify-center
              w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-foreground
              hover:bg-foreground/5
              transition-colors duration-[120ms]
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus
            "
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Mobile Menu Sheet */}
      <Dialog open={menuOpen} onOpenChange={(open) => !open && closeMenu()}>
        <DialogContent
          side="right"
          showCloseButton={false}
          className={cn(
            SITE_FONTS,
            'lg:hidden w-[min(22rem,88vw)] bg-surface border-l border-border flex flex-col pt-20 pb-8 px-6 overflow-y-auto',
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
                      'flex min-h-[3.25rem] items-center rounded-xl px-3 font-display text-[1.375rem] font-bold tracking-[-0.025em] text-foreground',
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
                <a
                  href="https://buymeacoffee.com/prodily"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeMenu}
                  className="
                    w-full inline-flex items-center justify-center gap-2 min-h-11 px-4
                    rounded-[0.875rem] bg-accent/15 text-[0.9375rem] font-semibold text-foreground
                    hover:bg-accent/25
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
                    className={cn(
                      'w-full inline-flex items-center justify-center min-h-[3.25rem] px-5 rounded-[0.875rem]',
                      'border border-border bg-surface text-[1rem] font-bold text-foreground',
                      'hover:border-border-strong hover:bg-surface-muted transition-colors duration-200',
                      FOCUS_RING,
                    )}
                  />
                )}

                <SessionCTA authenticated={authenticated} size="lg" onNavigate={closeMenu} />
              </div>
            </DialogContent>
          </Dialog>
    </>
  )
}
