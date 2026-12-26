'use client'

/**
 * The homepage's signup link, with an analytics location for each place it is used.
 * `useSessionCta` is false until the session check answers, so the server HTML and the first
 * client render agree; signed-in visitors then see `signedInLabel`.
 */

import Link from 'next/link'

import { useSessionCta, useSignupHref } from '@/hooks/use-session-cta'
import { trackDashboardCTAClick, trackHeroCTAClick, type HeroCTALocation } from '@/lib/analytics'
import { BUTTON_WHITE } from '@/components/marketing/styles'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

interface FinalCtaLinkProps {
  location?: HeroCTALocation
  label?: string
  signedInLabel?: string
  signedInPath?: string
  className?: string
}

export function FinalCtaLink({
  location = 'final_cta',
  label = 'Start learning free',
  signedInLabel = 'Go to dashboard',
  signedInPath = '/dashboard',
  className = BUTTON_WHITE,
}: FinalCtaLinkProps) {
  const style = cn(className, 'sm:min-w-[11.5rem]')
  const signupHref = useSignupHref()
  const { authenticated } = useSessionCta()

  if (authenticated) {
    return (
      <Link href={appHref(signedInPath)} onClick={() => trackDashboardCTAClick(location)} className={style}>
        {signedInLabel}
      </Link>
    )
  }

  return (
    <Link href={signupHref} onClick={() => trackHeroCTAClick(location)} className={style}>
      {label}
    </Link>
  )
}
