'use client'

/**
 * The two self-switching panels on the homepage: the nine-module path and the public
 * portfolio preview. One file so the page gains a single client boundary.
 *
 * Both take server-rendered content as nodes and only decide which one is showing, so no
 * course data or drawing code reaches the browser. All panels share one grid cell, which
 * keeps the height steady while they change. Timing and pausing live in useAutoSwitch.
 */

import type { CSSProperties, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { EYEBROW, SHADOW_PAPER } from '@/components/marketing/styles'
import { AUTO_SWITCH_MS, useAutoSwitch } from '@/hooks/use-auto-switch'
import { cn } from '@/lib/utils'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

function PauseButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={paused ? 'Resume switching' : 'Pause switching'}
      onClick={onToggle}
      className="size-11 shrink-0 rounded-xl text-foreground hover:bg-surface/70"
    >
      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
    </Button>
  )
}

/** Previous and next, for screens where the clickable module list is hidden. */
function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={onClick}
      className="size-11 shrink-0 rounded-xl text-foreground hover:bg-surface/70 lg:hidden"
    >
      {children}
    </Button>
  )
}

export interface PathStep {
  /** "01" to "09". */
  index: string
  title: string
  /** Capstone the module ends in. */
  capstone: string
  /** `var(--color-skill-…)`. */
  color: string
}

interface PathSwitcherProps {
  steps: readonly PathStep[]
  documents: readonly ReactNode[]
  /** Section heading, rendered on the server. */
  intro: ReactNode
  /** Link under the list. */
  footer: ReactNode
}

export function PathSwitcher({ steps, documents, intro, footer }: PathSwitcherProps) {
  const { index, setIndex, running, paused, setPaused, holdProps, canAutoplay } = useAutoSwitch(steps.length)

  return (
    <div {...holdProps} className="flex flex-col lg:min-h-[42.5rem] lg:flex-row">
      <div className="flex min-w-0 flex-col justify-center p-6 pb-3 sm:p-8 sm:pb-4 lg:w-[42%] lg:p-12">
        {intro}

        <div className="relative mt-5 lg:mt-8 lg:pl-5">
          <span aria-hidden="true" className="absolute inset-y-1.5 left-0 hidden w-[3px] overflow-hidden rounded-full bg-surface-muted lg:block">
            <span
              className="block h-full w-full origin-top bg-primary transition-transform duration-500 ease-out-quint motion-reduce:transition-none"
              style={{ transform: `scaleY(${(index + 1) / steps.length})` }}
            />
          </span>
          <ol className="grid min-h-[6.5rem] content-start lg:min-h-[26rem]">
            {steps.map((step, i) => {
              const active = i === index
              return (
                <li key={step.index} className={cn(!active && 'max-lg:hidden')}>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => setIndex(i)}
                    className={cn(
                      'flex h-auto min-h-10 w-full items-baseline justify-start gap-4 whitespace-normal rounded-lg px-2 py-2 text-left hover:bg-transparent hover:text-foreground',
                      active ? 'text-foreground' : i < index ? 'text-foreground' : 'text-ink-muted',
                    )}
                  >
                    <span className={cn('w-6 shrink-0 text-[0.8125rem] font-bold tabular-nums', active && 'text-primary')}>
                      {step.index}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block font-display text-[1.0625rem] font-bold leading-tight tracking-[-0.015em]',
                          active && 'text-[1.3125rem]',
                        )}
                      >
                        {step.title}
                      </span>
                      <span className={cn('mt-1.5 text-[0.90625rem] font-normal leading-normal text-ink-muted', active ? 'block' : 'hidden')}>
                        You write: <span className="font-semibold text-foreground">{step.capstone}</span>
                      </span>
                    </span>
                  </Button>
                </li>
              )
            })}
          </ol>
        </div>
        {footer}
      </div>

      <div
        className="m-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-[color-mix(in_srgb,var(--skill)_13%,var(--color-surface))] p-4 transition-colors duration-500 sm:m-3 sm:rounded-[1.25rem] sm:p-6 motion-reduce:transition-none"
        style={{ '--skill': steps[index].color } as CSSProperties}
      >
        <div className="flex items-center justify-between gap-4">
          <p className={cn(EYEBROW, 'text-foreground')}>
            Capstone {index + 1} of {steps.length}
          </p>
          <div className="flex items-center gap-1">
            <p className="text-right text-body-sm font-semibold text-ink-muted max-sm:hidden">
              {index + 1} {index === 0 ? 'document' : 'documents'} in your portfolio
            </p>
            <StepButton label="Previous module" onClick={() => setIndex((index + steps.length - 1) % steps.length)}>
              <ChevronLeft size={18} aria-hidden="true" />
            </StepButton>
            <StepButton label="Next module" onClick={() => setIndex((index + 1) % steps.length)}>
              <ChevronRight size={18} aria-hidden="true" />
            </StepButton>
            {canAutoplay ? <PauseButton paused={paused} onToggle={() => setPaused((p) => !p)} /> : null}
          </div>
        </div>

        <div className="grid min-h-0 flex-1 place-items-center px-2 pb-6 pt-10 sm:px-8 lg:px-10">
          {documents.map((document, i) => {
            const depth = index - i
            const style: CSSProperties =
              depth < 0
                ? { transform: 'translateY(40%) scale(0.96)', opacity: 0, zIndex: 12 }
                : {
                    transform: `translate(${depth * -14}px, ${depth * -13}px) rotate(${depth * -1.4}deg) scale(${1 - depth * 0.035})`,
                    opacity: depth > 3 ? 0 : 1 - depth * 0.28,
                    zIndex: 10 - depth,
                  }
            return (
              <div
                key={steps[i].index}
                aria-hidden={depth !== 0 || undefined}
                style={style}
                className={cn(
                  'w-full max-w-[40rem] rounded-[10px] transition-[transform,opacity] duration-[650ms] ease-out-quint [grid-area:1/1] motion-reduce:transition-none',
                  SHADOW_PAPER,
                )}
              >
                {document}
              </div>
            )
          })}
        </div>

        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
          {canAutoplay ? (
            <span
              key={`${index}-${running}`}
              className={cn('block h-full w-full origin-left bg-foreground', running ? 'animate-switch-progress' : 'scale-x-0')}
              style={{ animationDuration: `${AUTO_SWITCH_MS}ms` }}
            />
          ) : (
            <span className="block h-full origin-left bg-foreground" style={{ transform: `scaleX(${(index + 1) / steps.length})` }} />
          )}
        </div>
      </div>
    </div>
  )
}

export interface PortfolioTab {
  label: string
  color: string
  /** Small module picture, rendered on the server. */
  icon: ReactNode
  /** The open document. */
  panel: ReactNode
}

interface PortfolioSwitcherProps {
  tabs: readonly PortfolioTab[]
  intro: ReactNode
  footer: ReactNode
  address: string
  learnerName: string
}

export function PortfolioSwitcher({ tabs, intro, footer, address, learnerName }: PortfolioSwitcherProps) {
  const { index, setIndex, paused, setPaused, holdProps, canAutoplay } = useAutoSwitch(tabs.length)

  return (
    <div {...holdProps} className="grid lg:grid-cols-[38%_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col p-6 sm:p-8 lg:p-12">
        {intro}
        <div role="group" aria-label="Choose a document" className="mt-7 flex flex-wrap gap-2">
          {tabs.map((tab, i) => (
            <Button
              key={tab.label}
              type="button"
              variant="ghost"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              style={{ '--skill': tab.color } as CSSProperties}
              className={cn(
                'h-auto min-h-11 rounded-xl bg-surface-muted px-4 text-[0.9375rem] font-semibold text-ink-muted transition-colors duration-200',
                'hover:bg-surface-muted hover:text-foreground aria-pressed:bg-tint-strong aria-pressed:text-foreground',
                FOCUS,
              )}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-2 lg:mt-auto lg:pt-10">
          {footer}
          {canAutoplay ? <PauseButton paused={paused} onToggle={() => setPaused((p) => !p)} /> : null}
        </div>
      </div>

      <div
        className="min-w-0 bg-[color-mix(in_srgb,var(--skill)_24%,var(--color-surface))] px-3 pt-4 transition-colors duration-500 sm:px-8 sm:pt-10 lg:px-10 motion-reduce:transition-none"
        style={{ '--skill': tabs[index].color } as CSSProperties}
      >
        <div className={cn('flex h-full flex-col overflow-hidden rounded-t-2xl bg-surface', SHADOW_PAPER)}>
          <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3 text-body-sm text-ink-muted">
            <span className="truncate">{address}</span>
            <span className="shrink-0 font-bold text-primary">Public</span>
          </div>
          <div className="grid flex-1 md:grid-cols-[12.75rem_minmax(0,1fr)]">
            <div aria-hidden="true" className="hidden bg-background p-4 md:block">
              <p className="font-display text-[1.1875rem] font-extrabold tracking-[-0.025em] text-foreground">{learnerName}</p>
              <p className="mt-1 text-body-sm text-ink-muted">Product portfolio</p>
              <ul className="mt-4 grid gap-1">
                {tabs.map((tab, i) => (
                  <li
                    key={tab.label}
                    style={{ '--skill': tab.color } as CSSProperties}
                    className={cn(
                      'flex items-center gap-3 rounded-xl p-2 text-[0.875rem] font-semibold leading-tight text-foreground transition-colors duration-200',
                      i === index && 'bg-tint',
                    )}
                  >
                    {tab.icon}
                    {tab.label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid min-w-0">
              {tabs.map((tab, i) => (
                <div
                  key={tab.label}
                  aria-hidden={i !== index || undefined}
                  className={cn(
                    'min-w-0 p-5 transition-opacity duration-300 [grid-area:1/1] sm:p-8 motion-reduce:transition-none',
                    i === index ? 'opacity-100' : 'invisible opacity-0',
                  )}
                >
                  {tab.panel}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
