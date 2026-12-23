'use client'

/**
 * The signup call to action used across the public website.
 *
 * A client island because it fires an analytics event on click and asks whether the
 * visitor is signed in. Signed-in visitors see "Go to dashboard" instead. `useSessionCta`
 * returns false until the session check answers, so the server HTML and the first client
 * render agree on the signup link, and both labels share one minimum width so the swap
 * changes the words and not the layout.
 *
 * `location` defaults to 'hero', which keeps its original literal event call.
 */

import Link from 'next/link'

import { useSessionCta, useSignupHref } from '@/hooks/use-session-cta'
import { trackDashboardCTAClick, trackHeroCTAClick } from '@/lib/analytics'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

type HeroCtaLocation = 'hero' | 'portfolio' | 'why'

interface HeroCtaLinkProps {
  location?: HeroCtaLocation
  className?: string
}

export function HeroCtaLink({ location = 'hero', className }: HeroCtaLinkProps) {
  const signupHref = useSignupHref()
  const { authenticated } = useSessionCta()
  const style = cn(BUTTON_PRIMARY, 'sm:min-w-[11.5rem]', className)

  if (authenticated) {
    return (
      <Link href={appHref('/dashboard')} onClick={() => trackDashboardCTAClick(location)} className={style}>
        Go to dashboard
      </Link>
    )
  }

  return (
    <Link
      href={signupHref}
      onClick={() => {
        if (location === 'hero') trackHeroCTAClick('hero')
        else trackHeroCTAClick(location)
      }}
      className={style}
    >
      Start learning free
    </Link>
  )
}
