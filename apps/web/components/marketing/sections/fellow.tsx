/**
 * PM Fellow, kept short until there are Fellows to show (server component).
 *
 * Rules are in docs/PORTFOLIO.md, section 2, and ADR-011. Copy here must not call it a
 * certificate or a credential, and must not suggest a job at Prodily or anywhere else.
 */

import { CONTAINER, SCROLL_OFFSET, SPLIT_TITLE, TINT_PANEL } from '@/components/marketing/styles'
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
            Publish a capstone, complete your profile, then ask us to review your portfolio. If we name you a Product Management Fellow, it
            shows at the top of your page.
          </p>
          <p className="text-ink-muted">Free to request. It is a distinction, not a job at Prodily.</p>
        </div>
      </div>
    </section>
  )
}
