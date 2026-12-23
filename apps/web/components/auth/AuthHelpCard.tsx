import React from 'react'
import { BRAND } from '@/lib/brand'
import { LINK_TEXT } from '@/components/marketing/styles'

interface AuthHelpCardProps {
  title: string
  description: string
}

/** Help note under a sign-in form: a hairline, one short paragraph, the support address. */
export function AuthHelpCard({ title, description }: AuthHelpCardProps) {
  return (
    <div className="mt-8 border-t border-border pt-6 text-[0.9375rem] leading-relaxed text-ink-muted">
      <div>
        <h2 className="inline font-bold text-foreground">{title}</h2> <span>{description}</span>
      </div>
      <a href={`mailto:${BRAND.supportEmail}`} className={`${LINK_TEXT} mt-1 inline-flex min-h-11 items-center`}>
        {BRAND.supportEmail}
      </a>
    </div>
  )
}
