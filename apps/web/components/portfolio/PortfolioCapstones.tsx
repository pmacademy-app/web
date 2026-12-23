'use client'

import React, { useState } from 'react'
import { ArrowRight, Award, Check, Link2 } from 'lucide-react'
import Link from 'next/link'
import type { PublicCapstoneItem } from '@/lib/portfolio/portfolio-db'
import { capstoneSharePath } from '@/lib/portfolio/portfolio'
import { Button } from '@/components/ui/button'
import { Model, moduleModel } from '@/components/marketing/site/art'
import { ARROW_NUDGE, SCROLL_OFFSET, SECTION_TITLE } from '@/components/marketing/styles'
import { capstoneSkillStyle } from '@/components/portfolio/FeaturedCapstoneCard'
import { cn } from '@/lib/utils'

interface PortfolioCapstonesProps {
  capstones: PublicCapstoneItem[]
  /** The portfolio owner: each capstone links to its own page (Growth R5 B13a). */
  username?: string
  /** A capstone already shown in the featured card; it is left out of this grid. */
  featuredId?: string | null
}

export function PortfolioCapstones({ capstones, username, featuredId = null }: PortfolioCapstonesProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopyLink = (capstoneId: string, moduleSlug: string) => {
    if (typeof window === 'undefined') return
    // The capstone's own page when there is one, else an anchor on this portfolio.
    const url = username
      ? new URL(capstoneSharePath(username, moduleSlug), window.location.origin)
      : Object.assign(new URL(window.location.href), { hash: `project-${capstoneId}` })
    navigator.clipboard.writeText(url.toString())
    setCopiedId(capstoneId)
    setTimeout(() => setCopiedId(null), 2500)
  }

  if (!capstones || capstones.length === 0) {
    return (
      <div id="capstones" className={cn(SCROLL_OFFSET, 'rounded-[1.375rem] border border-border bg-surface px-6 py-12 text-center sm:rounded-3xl sm:py-16')}>
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
          <Award aria-hidden="true" className="size-7" />
        </span>
        <h3 className="mt-5 font-display text-[1.375rem] font-extrabold tracking-[-0.03em] text-foreground">
          No Public Capstones Published Yet
        </h3>
        <p className="mx-auto mt-2 max-w-[46ch] text-[1rem] leading-relaxed text-ink-muted">
          Capstones submitted in the workspace will appear here when completed and set to public view.
        </p>
      </div>
    )
  }

  const others = capstones.filter((cap) => cap.id !== featuredId)
  // Everything published is already in the featured card above.
  if (others.length === 0) return null

  return (
    <div id="capstones" className={SCROLL_OFFSET}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2 px-1 sm:px-4">
        <h2 className={SECTION_TITLE}>{featuredId ? 'More published work' : 'Applied Capstones & Projects'}</h2>
        <p className="text-[1rem] font-semibold text-ink-muted">
          {capstones.length} Applied Project{capstones.length === 1 ? '' : 's'}
        </p>
      </div>

      <ul className="mt-6 grid gap-3 sm:mt-8 md:grid-cols-2 lg:grid-cols-3">
        {others.map((cap) => {
          const isCopied = copiedId === cap.id
          const formattedDate = new Date(cap.submittedAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          })
          const readTimeMinutes = Math.max(1, Math.ceil(cap.wordCount / 200))

          return (
            <li key={cap.id} className="min-w-0">
              <article
                id={`project-${cap.id}`}
                style={capstoneSkillStyle(cap.competencyCluster)}
                className="bg-tint relative flex h-full scroll-mt-24 flex-col rounded-[1.375rem] p-3 sm:rounded-[1.75rem]"
              >
                <Model name={moduleModel(cap.moduleNumber)} size={88} className="ml-2 mt-2 sm:ml-3 sm:mt-3" />

                <div className="flex flex-1 flex-col px-2 pb-2 pt-5 sm:px-3">
                  <p className="text-tint text-[0.9375rem] font-semibold leading-snug">
                    Capstone {cap.moduleNumber}, {cap.moduleTitle}
                  </p>
                  <h3 className="mt-1.5 font-display text-[1.375rem] font-extrabold leading-[1.12] tracking-[-0.03em] text-foreground text-balance [overflow-wrap:anywhere]">
                    {username ? (
                      <Link
                        href={capstoneSharePath(username, cap.moduleSlug)}
                        className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-focus"
                      >
                        {cap.title}
                      </Link>
                    ) : (
                      cap.title
                    )}
                  </h3>
                  <p className="mt-2 text-[0.875rem] leading-snug text-ink-muted">
                    {cap.deliverableType}, {formattedDate}. ~{readTimeMinutes} min read.{' '}
                    {cap.status === 'reviewed' ? 'Reviewed by Prodily.' : 'Submitted to Prodily.'}
                  </p>
                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-[0.9375rem] leading-relaxed text-foreground/80 [overflow-wrap:anywhere]">
                    {cap.content}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <span className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-bold text-foreground">
                      Read it
                      <ArrowRight aria-hidden="true" className={cn('size-4', ARROW_NUDGE)} />
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => handleCopyLink(cap.id, cap.moduleSlug)}
                      aria-label={`Share: copy direct link to ${cap.title}`}
                      title="Copy direct link to this project"
                      className="relative z-10 h-11 min-w-11 gap-1.5 rounded-[0.75rem] px-3 text-[0.875rem] font-semibold text-ink-muted hover:bg-surface hover:text-foreground"
                    >
                      {isCopied ? (
                        <>
                          <Check aria-hidden="true" className="size-4 text-primary" />
                          <span className="text-primary">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Link2 aria-hidden="true" className="size-4" />
                          <span className="max-sm:sr-only">Share</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
