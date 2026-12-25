'use client'

/**
 * The hero's signup call to action.
 *
 * A client island because it fires an analytics event on click and asks whether the
 * visitor is signed in. Signed-in visitors see "Go to dashboard" instead. `useSessionCta`
 * returns false until the session check answers, so the server HTML and the first client
 * render agree on the signup link, and both labels share one minimum width so the swap
 * changes the words and not the layout.
 */

import Link from 'next/link'

import { useSessionCta, useSignupHref } from '@/hooks/use-session-cta'
import { trackDashboardCTAClick, trackHeroCTAClick } from '@/lib/analytics'
import { BUTTON_WHITE } from '@/components/marketing/styles'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

const STYLE = cn(BUTTON_WHITE, 'sm:min-w-[11.5rem]')

export function HeroCtaLink() {
  const signupHref = useSignupHref()
  const { authenticated } = useSessionCta()

  if (authenticated) {
    return (
      <Link href={appHref('/dashboard')} onClick={() => trackDashboardCTAClick('hero')} className={STYLE}>
        Go to dashboard
      </Link>
    )
  }

  return (
    <Link href={signupHref} onClick={() => trackHeroCTAClick('hero')} className={STYLE}>
      Start learning free
    </Link>
  )
}
