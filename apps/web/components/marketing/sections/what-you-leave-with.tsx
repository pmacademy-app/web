/**
 * "What you leave with": the three things a learner keeps after the course.
 *
 * 1. Portfolio: a drawn page under the sample name.
 * 2. Certificate: the exported sample render, labelled as a sample. It has no
 *    verification link on purpose, because a sample has nothing to verify.
 * 3. PM Fellow: a distinction a person on the team grants on request. The copy says only
 *    what lib/fellow/fellow.ts does.
 *
 * Server component.
 */

import type { ReactNode } from 'react'
import Image from 'next/image'

import { Model } from '@/components/marketing/site/art'
import {
  BOX,
  BOX_WRAP,
  CARD_TITLE,
  EYEBROW,
  SCROLL_OFFSET,
  SECTION_GAP,
  SECTION_TITLE,
  SHADOW_PAPER,
  skillAccent,
} from '@/components/marketing/styles'
import { SAMPLE_CERTIFICATE_LABEL, SAMPLE_CERTIFICATE_SRC, SAMPLE_LEARNER_NAME } from '@/config/marketing'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

function ProofCard({ skill, title, text, picture }: { skill: string; title: string; text: string; picture: ReactNode }) {
  return (
    <article
      style={skillAccent(skill)}
      className="bg-tint flex min-w-0 flex-col rounded-3xl p-4 pb-7 sm:rounded-[2rem] sm:p-6 sm:pb-8"
    >
      <div className="grid h-60 place-items-center">{picture}</div>
      <h3 className={cn(CARD_TITLE, 'mt-6 text-[1.375rem] font-extrabold leading-[1.2] sm:text-[1.5rem] sm:leading-[1.2]')}>{title}</h3>
      <p className="mt-3 text-body leading-relaxed text-ink-muted text-pretty">{text}</p>
    </article>
  )
}

export function WhatYouLeaveWithSection() {
  return (
    <section
      id="leave-with"
      aria-labelledby="leave-with-heading"
      data-home-section="leave-with"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={BOX_WRAP}>
        <div className={BOX}>
          <div className="p-6 pb-0 sm:p-8 sm:pb-0 lg:p-12 lg:pb-0">
            <p className={EYEBROW}>Proof</p>
            <h2 id="leave-with-heading" className={cn(SECTION_TITLE, 'mt-3')}>
              What you leave with
            </h2>
          </div>

          <div className="grid gap-3 p-3 pt-7 sm:gap-4 sm:p-6 sm:pt-9 lg:grid-cols-3 lg:p-8 lg:pt-11">
            <ProofCard
              skill="strategy"
              title="One link that shows your product work"
              text="You choose which deliverables to publish."
              picture={
                <div aria-hidden="true" className={cn('w-full rounded-2xl bg-surface p-5', SHADOW_PAPER)}>
                  <p className="truncate text-body-sm text-ink-muted">{BRAND.domain}/p/your-name</p>
                  <p className="mt-3 font-display text-h3 font-extrabold tracking-[-0.03em] text-foreground">{SAMPLE_LEARNER_NAME}</p>
                  <p className="text-body-sm text-ink-muted">Product portfolio</p>
                  <div className="mt-4 flex gap-2.5">
                    <Model name="module-2" size={80} className="rounded-2xl" />
                    <Model name="module-5" size={80} className="rounded-2xl" />
                    <Model name="module-9" size={80} className="rounded-2xl" />
                  </div>
                </div>
              }
            />
            <ProofCard
              skill="growth"
              title="A certificate anyone can check"
              text="Finish every lesson, add it to LinkedIn in one click, and share a public verification link."
              picture={
                <Image
                  src={SAMPLE_CERTIFICATE_SRC}
                  alt={`${SAMPLE_CERTIFICATE_LABEL} made out to ${SAMPLE_LEARNER_NAME}. Not a real credential.`}
                  width={2200}
                  height={1400}
                  sizes="(min-width: 1024px) 340px, calc(100vw - 4.5rem)"
                  className={cn('block h-auto max-h-full w-auto max-w-full rounded-lg', SHADOW_PAPER)}
                />
              }
            />
            <ProofCard
              skill="execution"
              title="PM Fellow. Complete your portfolio, then an admin reviews it."
              text="Free. Every requirement still applies."
              picture={<Model name="medal" size={176} className={cn('rounded-[2rem]', SHADOW_PAPER)} />}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
