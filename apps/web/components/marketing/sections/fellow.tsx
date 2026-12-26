/**
 * PM Fellow and how to apply (server component). The steps follow the readiness items in
 * lib/portfolio/portfolio-readiness.ts.
 *
 * Rules are in docs/PORTFOLIO.md, section 2, and ADR-011. Copy here must not call it a
 * certificate or a credential, and must not suggest a job at Prodily or anywhere else.
 */

import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

import { CONTAINER, LINK_TEXT, SCROLL_OFFSET, SPLIT_TITLE, TINT_PANEL } from '@/components/marketing/styles'
import { appHref } from '@/lib/hosts'
import { cn } from '@/lib/utils'

export function FellowSection() {
  return (
    <section id="fellow" aria-labelledby="fellow-heading" data-home-section="fellow" className={cn(CONTAINER, SCROLL_OFFSET, 'pt-5')}>
      <div className={cn(TINT_PANEL, 'grid gap-4 px-6 py-8 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-12 md:px-10 md:py-12')}>
        <h2 id="fellow-heading" className={SPLIT_TITLE}>
          Become a PM Fellow
        </h2>
        <div className="space-y-2 text-[1.0625rem] text-ink-body text-pretty">
          <p>
            Ask us to review your portfolio. If we name you a Product Management Fellow, it shows at the top of your page. It is free, and it is
            a distinction, not a job at Prodily.
          </p>
          <details className="group">
            <summary className={cn(LINK_TEXT, 'inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden')}>
              How to apply
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform duration-200 ease-out-quint group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <ol className="list-decimal space-y-1.5 pb-2 pl-5 pt-1">
              <li>Publish at least one capstone.</li>
              <li>Choose a username and make your portfolio public.</li>
              <li>Add your name, a photo, a bio and one professional link.</li>
              <li>
                Open{' '}
                <Link href={appHref('/settings?tab=portfolio')} prefetch={false} className={LINK_TEXT}>
                  portfolio settings
                </Link>{' '}
                and choose Request PM Fellow.
              </li>
            </ol>
          </details>
        </div>
      </div>
    </section>
  )
}
