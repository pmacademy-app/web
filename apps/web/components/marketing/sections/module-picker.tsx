'use client'

/** The nine modules as buttons; hovering or pressing one shows its capstone document. */

import { useRef, useState } from 'react'

import { SHEET } from '@/components/marketing/styles'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface PathModule {
  number: number
  title: string
  document: string
  line: string
  sections: string[]
}

export function ModulePicker({ modules }: { modules: PathModule[] }) {
  const [index, setIndex] = useState(0)
  const paper = useRef<HTMLDivElement>(null)
  const current = modules[index]

  return (
    <div className="mt-8 grid gap-5 md:mt-[3.25rem] md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-10">
      <ol className="grid content-start">
        {modules.map((module, i) => (
          <li key={module.number}>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={i === index}
              onClick={() => {
                setIndex(i)
                // On a phone the document sits below the list: bring it into view.
                if (window.matchMedia?.('(max-width: 767px)').matches) paper.current?.scrollIntoView({ block: 'nearest' })
              }}
              onPointerEnter={(e) => {
                // Mouse only: a touch scroll must not change the document.
                if (e.pointerType === 'mouse') setIndex(i)
              }}
              className={cn(
                'h-auto min-h-14 w-full justify-start gap-3.5 whitespace-normal rounded-none border-0 border-t border-border px-3.5 py-2 text-left font-display text-[1.0625rem] font-semibold leading-[1.3] tracking-[-0.015em] text-ink-body hover:bg-transparent hover:text-foreground md:min-h-[4.125rem] md:gap-[1.125rem] md:px-5 md:text-[1.15625rem]',
                i === 0 && 'border-t-transparent',
                i === index &&
                  'rounded-[0.875rem] border-t-transparent bg-primary-soft text-foreground hover:bg-primary-soft aria-pressed:bg-primary-soft',
              )}
            >
              <span className={cn('w-3.5 shrink-0 text-[0.9375rem] tabular-nums text-ink-muted', i === index && 'text-primary')}>
                {module.number}
              </span>
              <span className="min-w-0">{module.title}</span>
            </Button>
          </li>
        ))}
      </ol>

      <div className="bg-sky-tall grid place-items-center rounded-[1.375rem] px-3.5 py-7 md:rounded-[1.875rem] md:p-11">
        <div ref={paper} aria-live="polite" className={cn(SHEET, 'scroll-mb-4 min-h-[27.5rem] w-full max-w-[25.625rem] px-[1.625rem] py-7 md:min-h-[29.375rem] md:px-10 md:py-[2.375rem]')}>
          <div key={current.number} className="transition-opacity duration-200 starting:opacity-0 motion-reduce:transition-none">
          <p className="text-[0.875rem] text-ink-muted">Module {current.number} capstone</p>
          <h3 className="mt-1.5 mb-3.5 font-display text-[2.125rem] font-bold leading-[1.1] tracking-[-0.035em] text-balance">
            {current.document}
          </h3>
          <p className="text-ink-muted">{current.line}</p>
          <ul className="mt-7">
            {current.sections.map((section) => (
              <li key={section} className="border-t border-border py-[0.8125rem] text-[1rem] font-medium">
                {section}
              </li>
            ))}
          </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
