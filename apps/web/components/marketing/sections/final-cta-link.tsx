'use client'

/**
 * The closing card's primary action. Same behaviour as `HeroCtaLink`, with its own
 * analytics location: signed-in visitors see "Go to dashboard" after the session check.
 */

import Link from 'next/link'

import { useSessionCta, useSignupHref } from '@/hooks/use-session-cta'
import { trackDashboardCTAClick, trackHeroCTAClick } from '@/lib/analytics'
import { BUTTON_PRIMARY } from '@/components/marketing/styles'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

const STYLE = cn(BUTTON_PRIMARY, 'sm:min-w-[11.5rem]')

export function FinalCtaLink() {
  const signupHref = useSignupHref()
  const { authenticated } = useSessionCta()

  if (authenticated) {
    return (
      <Link href={appHref('/dashboard')} onClick={() => trackDashboardCTAClick('final_cta')} className={STYLE}>
        Go to dashboard
      </Link>
    )
  }

  return (
    <Link href={signupHref} onClick={() => trackHeroCTAClick('final_cta')} className={STYLE}>
      Start learning free
    </Link>
  )
}
