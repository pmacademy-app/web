'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import type { PublicCapstoneItem } from '@/lib/portfolio/portfolio-db'
import { capstoneSharePath } from '@/lib/portfolio/portfolio'
import { ArrowRight, Check, CheckCircle2, ChevronDown, ChevronUp, Link2, Quote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { ARROW_NUDGE, BUTTON_PRIMARY, SHADOW_PAPER, skillAccent } from '@/components/marketing/styles'
import { SKILL_CLUSTER_IDS } from '@/lib/skillRadar'
import { cn } from '@/lib/utils'

interface FeaturedCapstoneCardProps {
  capstone: PublicCapstoneItem
  /** The portfolio owner: when given, the card links to the capstone's own page. */
  username?: string
}

/** The capstone's skill colour, or the brand green when the cluster is not one of the seven. */
export function capstoneSkillStyle(cluster: string): Record<string, string> | undefined {
  return (SKILL_CLUSTER_IDS as readonly string[]).includes(cluster) ? skillAccent(cluster) : undefined
}

export function FeaturedCapstoneCard({ capstone, username }: FeaturedCapstoneCardProps) {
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
      aria-label="Featured Applied Project"
      style={capstoneSkillStyle(capstone.competencyCluster)}
      className="scroll-mt-24 overflow-hidden rounded-[1.375rem] border border-border bg-surface p-2 sm:rounded-3xl sm:p-3"
    >
      <div className="grid gap-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-3">
        <div aria-hidden="true" className="bg-tint grid place-items-center rounded-[1.125rem] p-5 sm:rounded-[1.5rem] sm:p-10">
          <Model name={moduleModel(capstone.moduleNumber)} size={208} className={cn('max-sm:!size-36', SHADOW_PAPER)} />
        </div>

        <div className="min-w-0 p-4 sm:p-6 lg:p-8">
          <p className="text-tint flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-semibold">
            <span aria-hidden="true" className="h-1.5 w-5 shrink-0 rounded-full bg-[var(--skill,var(--color-primary))]" />
            Featured Artifact
            <span className="font-medium text-ink-muted">
              Module {capstone.moduleNumber.toString().padStart(2, '0')}: {capstone.moduleTitle}
            </span>
          </p>

          <h2 className="mt-4 font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-tint text-balance [overflow-wrap:anywhere]">
            {capstone.title}
          </h2>

          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-ink-muted">
            <span className="font-semibold text-foreground">{capstone.deliverableType}</span>
            <span>{formattedDate}</span>
            <span>
              ~{readTimeMinutes} min read ({capstone.wordCount} words)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
              {capstone.status === 'reviewed' ? 'Reviewed by Prodily' : 'Submitted to Prodily'}
            </span>
          </p>

          {capstone.learningObjectives && capstone.learningObjectives.length > 0 && (
            <div className="mt-5">
              <p className="text-[0.8125rem] font-semibold text-ink-muted">Core PM Judgment Skills Evaluated</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {capstone.learningObjectives.map((obj, i) => (
                  <li key={i} className="rounded-[0.625rem] bg-tint px-3 py-1.5 text-[0.875rem] leading-snug text-foreground">
                    {obj}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5">
            <div
              className={cn(
                'relative whitespace-pre-line text-[1rem] leading-relaxed text-foreground/90 [overflow-wrap:anywhere]',
                isExpanded ? '' : 'max-h-44 overflow-hidden',
              )}
            >
              {capstone.content}
              {!isExpanded && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-surface to-transparent" />
              )}
            </div>

            <Button
              type="button"
              variant="link"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              className="mt-2 h-11 gap-1.5 text-[0.9375rem] font-bold no-underline hover:text-foreground hover:no-underline"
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
          </div>

          {capstone.reflection && (
            <div className="mt-5 rounded-[1rem] bg-tint p-4 text-[0.9375rem]">
              <p className="flex items-center gap-1.5 font-bold text-tint">
                <Quote aria-hidden="true" className="size-4" />
                Learner Retrospective &amp; Reflection
              </p>
              <p className="mt-2 italic leading-relaxed text-foreground/80 [overflow-wrap:anywhere]">
                &ldquo;{capstone.reflection.content}&rdquo;
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {username && (
              <Link href={capstoneSharePath(username, capstone.moduleSlug)} className={cn(BUTTON_PRIMARY, 'min-h-12')}>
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
              className="h-12 gap-1.5 rounded-[0.875rem] px-4 text-[0.9375rem] font-bold"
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
      </div>
    </section>
  )
}
