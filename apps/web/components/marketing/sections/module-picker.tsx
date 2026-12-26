'use client'

/**
 * The nine modules as buttons; hovering or pressing one shows its capstone document.
 * A list beside the document on desktop, a row that scrolls sideways above it on phones.
 */

import { useState } from 'react'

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
  const current = modules[index]

  return (
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-5 md:mt-[3.25rem] md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-10">
      <ol className="-mx-5 flex gap-1.5 overflow-x-auto px-5 py-1 md:mx-0 md:grid md:content-start md:p-0">
        {modules.map((module, i) => (
          <li key={module.number} className="max-md:shrink-0">
            <Button
              type="button"
              variant="ghost"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              onPointerEnter={(e) => {
                // Mouse only: a touch scroll must not change the document.
                if (e.pointerType === 'mouse') setIndex(i)
              }}
              className={cn(
                'h-auto min-h-12 w-full justify-start gap-2.5 rounded-xl border-0 bg-surface-muted px-4 py-2 text-left font-display text-[1rem] font-semibold leading-[1.3] tracking-[-0.015em] text-ink-body hover:text-foreground',
                'md:min-h-[4.125rem] md:gap-[1.125rem] md:whitespace-normal md:rounded-none md:border-t md:border-border md:bg-transparent md:px-5 md:text-[1.15625rem] md:hover:bg-transparent',
                i === 0 && 'md:border-t-transparent',
                i === index &&
                  'max-md:bg-foreground max-md:text-background max-md:hover:bg-foreground max-md:hover:text-background max-md:aria-pressed:bg-foreground max-md:aria-pressed:text-background md:rounded-[0.875rem] md:border-t-transparent md:bg-primary-soft md:text-foreground md:hover:bg-primary-soft md:aria-pressed:bg-primary-soft',
              )}
            >
              <span className={cn('shrink-0 text-[0.9375rem] tabular-nums md:w-3.5 md:text-ink-muted', i === index && 'md:text-primary')}>
                {module.number}
              </span>
              <span className="min-w-0">{module.title}</span>
            </Button>
          </li>
        ))}
      </ol>

      <div className="bg-sky-tall grid place-items-center rounded-[1.375rem] px-3.5 py-7 md:rounded-[1.875rem] md:p-11">
        <div aria-live="polite" className={cn(SHEET, 'min-h-[25rem] w-full max-w-[25.625rem] px-[1.625rem] py-7 md:min-h-[29.375rem] md:px-10 md:py-[2.375rem]')}>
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
