'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import type { PublicCapstoneItem } from '@/lib/portfolio/portfolio-db'
import { capstoneSharePath } from '@/lib/portfolio/portfolio'
import { ArrowRight, Check, CheckCircle2, ChevronDown, ChevronUp, Link2, Quote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ARROW_NUDGE, BUTTON_PRIMARY, BUTTON_SMALL, SHEET, TINT_PANEL } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

interface FeaturedCapstoneCardProps {
  capstone: PublicCapstoneItem
  /** The portfolio owner: when given, the card links to the capstone's own page. */
  username?: string
  /** The capstone text, already formatted on the server. */
  children: React.ReactNode
}

export function FeaturedCapstoneCard({ capstone, username, children }: FeaturedCapstoneCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    url.hash = `featured-project-${capstone.id}`
    navigator.clipboard.writeText(url.toString())
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const formattedDate = new Date(capstone.submittedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const readTimeMinutes = Math.max(1, Math.ceil(capstone.wordCount / 200))

  return (
    <section
      id={`featured-project-${capstone.id}`}
      aria-label="Featured applied project"
      className={cn(TINT_PANEL, 'scroll-mt-24 p-2 md:p-12')}
    >
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-14">
        <div className="order-first min-w-0 p-3 md:p-0">
          <p className="text-[0.875rem] text-ink-muted">
            Featured, Module {capstone.moduleNumber} capstone: {capstone.moduleTitle}
          </p>

          <h2 className="mt-2 font-display text-[clamp(1.875rem,3vw,2.625rem)] font-bold leading-[1.08] tracking-[-0.035em] text-foreground text-balance [overflow-wrap:anywhere]">
            {capstone.title}
          </h2>

          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-ink-muted">
            <span className="font-semibold text-foreground">{capstone.deliverableType}</span>
            <span>{formattedDate}</span>
            <span>
              ~{readTimeMinutes} min read ({capstone.wordCount} words)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="size-4 text-brand" />
              {capstone.status === 'reviewed' ? 'Reviewed by Prodily' : 'Submitted to Prodily'}
            </span>
          </p>

          {capstone.learningObjectives && capstone.learningObjectives.length > 0 && (
            <ul aria-label="What this project covers" className="mt-5 list-disc space-y-1 pl-5 text-[0.9375rem] leading-snug text-ink-muted">
              {capstone.learningObjectives.map((obj, i) => (
                <li key={i}>{obj}</li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {username && (
              <Link href={capstoneSharePath(username, capstone.moduleSlug)} className={cn(BUTTON_PRIMARY, BUTTON_SMALL)}>
                Read the case study
                <ArrowRight aria-hidden="true" className={cn('size-4', ARROW_NUDGE)} />
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyLink}
              aria-label="Share: copy direct link to featured project"
              title="Copy direct link to this project"
              className="h-11 gap-1.5 rounded-xl px-4 text-[0.9375rem] font-semibold"
            >
              {copied ? (
                <>
                  <Check aria-hidden="true" className="size-4 text-primary" />
                  <span className="text-primary">Copied!</span>
                </>
              ) : (
                <>
                  <Link2 aria-hidden="true" className="size-4" />
                  <span>Share</span>
                </>
              )}
            </Button>
          </div>
        </div>

        <div className={cn(SHEET, 'min-w-0 p-6 md:p-10')}>
          <div
            className={cn(
              'relative',
              isExpanded ? '' : 'max-h-64 overflow-hidden',
            )}
          >
            {children}
            {!isExpanded && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-surface to-transparent" />
            )}
          </div>

          <Button
            type="button"
            variant="link"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            className="mt-2 h-auto min-h-11 gap-1.5 whitespace-normal px-0 text-left text-[0.9375rem] font-bold no-underline hover:text-foreground hover:no-underline"
          >
            {isExpanded ? (
              <>
                <span>Collapse artifact preview</span>
                <ChevronUp aria-hidden="true" className="size-4" />
              </>
            ) : (
              <>
                <span>Read complete deliverable ({capstone.wordCount} words)</span>
                <ChevronDown aria-hidden="true" className="size-4" />
              </>
            )}
          </Button>

          {capstone.reflection && (
            <div className="mt-5 border-l-[3px] border-brand pl-4 text-[0.9375rem]">
              <p className="flex items-center gap-1.5 font-bold text-foreground">
                <Quote aria-hidden="true" className="size-4 text-brand" />
                Learner retrospective and reflection
              </p>
              <p className="mt-2 leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                &ldquo;{capstone.reflection.content}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
