'use client'

/**
 * Signup links that carry the visitor's utm_* parameters to /signup.
 *
 * The server (and the first client render) emit the plain `appHref('/signup')`, so
 * static pages stay static and hydration matches. After mount the href is upgraded
 * with `withForwardedUtm(href, window.location.search)`: only sanitized utm values,
 * no cookie and no storage. The link text and layout never change.
 */

import { useMemo, useSyncExternalStore, type ComponentProps } from 'react'
import Link from 'next/link'

import { withForwardedUtm } from '@/lib/attribution/signup-attribution'
import { appHref } from '@/lib/hosts'

const subscribe = () => () => {}
const clientSearch = () => window.location.search
const serverSearch = () => ''

/** The signup href: plain on the server and during hydration, utm-tagged after mount. */
export function useSignupHref(): string {
  const search = useSyncExternalStore(subscribe, clientSearch, serverSearch)
  return useMemo(() => withForwardedUtm(appHref('/signup'), search), [search])
}

type SignupLinkProps = Omit<ComponentProps<typeof Link>, 'href'>

export function SignupLink(props: SignupLinkProps) {
  const href = useSignupHref()
  return <Link {...props} href={href} />
}
