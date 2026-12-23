'use client'

import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'

import { PageHeader } from '@/components/marketing/site/page-parts'
import { SearchField } from '@/components/marketing/site/search-field'
import { BOX_WRAP, BUTTON_PRIMARY, skillAccent } from '@/components/marketing/styles'
import { FAQ_ITEMS } from '@/config/content'
import { trackFAQExpand } from '@/lib/analytics'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'

interface FAQExplorerProps {
  /** Drawn here so the search field can sit in it. */
  header: { title: string; eyebrow: string; lead: string }
}

export function FAQExplorer({ header }: FAQExplorerProps) {
  const prefersReducedMotion = useReducedMotion()
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [searchQuery, setSearchQuery] = useState('')
  // The answer that is animating shut. It stays mounted until its collapse
  // transition ends, the way AnimatePresence kept an exiting child in the DOM.
  const [closingIndex, setClosingIndex] = useState<number | null>(null)
  // Like AnimatePresence initial={false}: the answer open on first paint does not
  // animate in; only answers opened by the user do.
  const [hasToggled, setHasToggled] = useState(false)

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return FAQ_ITEMS.map((item, idx) => ({ ...item, originalIndex: idx }))
    const query = searchQuery.toLowerCase()
    return FAQ_ITEMS.map((item, idx) => ({ ...item, originalIndex: idx })).filter(
      (item) =>
        item.question.toLowerCase().includes(query) ||
        item.answer.toLowerCase().includes(query),
    )
  }, [searchQuery])

  const toggleItem = (originalIndex: number) => {
    setHasToggled(true)
    setClosingIndex(prefersReducedMotion ? null : openIndex)
    if (openIndex === originalIndex) {
      setOpenIndex(null)
    } else {
      setOpenIndex(originalIndex)
      trackFAQExpand(originalIndex)
    }
  }

  return (
    <>
      <PageHeader eyebrow={header.eyebrow} title={header.title} lead={header.lead} model="model-question" skill="discovery">
        <SearchField label="Search questions" value={searchQuery} onChange={setSearchQuery} />
      </PageHeader>

      <div className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
        <div className="rounded-[1.75rem] border border-border bg-surface-muted p-2 sm:rounded-[2.5rem] sm:p-8 lg:p-12">
          {filteredItems.length === 0 ? (
            <div className="mx-auto max-w-[47.5rem] rounded-[1.75rem] bg-surface p-8 text-center sm:p-12">
              <p className="font-display text-[1.375rem] font-bold tracking-[-0.025em] text-foreground">No questions found</p>
              <p className="mt-2 text-[1rem] text-ink-muted">No answers matched &quot;{searchQuery}&quot;. Try searching with a different term.</p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={cn(BUTTON_PRIMARY, 'mt-6')}
              >
                Reset search
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-[47.5rem] space-y-2.5">
              {filteredItems.map((item) => {
                const isOpen = openIndex === item.originalIndex

                return (
                  <div
                    key={item.question}
                    style={skillAccent('discovery')}
                    className={cn(
                      'overflow-hidden rounded-[1.75rem] transition-colors duration-200 motion-reduce:transition-none',
                      isOpen ? 'bg-tint' : 'bg-surface',
                    )}
                  >
                    <button
                      type="button"
                      id={`faq-btn-${item.originalIndex}`}
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${item.originalIndex}`}
                      onClick={() => toggleItem(item.originalIndex)}
                      className="flex min-h-[4.75rem] w-full items-center justify-between gap-4 rounded-[1.75rem] px-5 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus sm:px-7"
                    >
                      <span className="font-display text-[1.0625rem] font-bold leading-snug tracking-[-0.025em] text-foreground text-balance sm:text-[1.25rem]">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-[0.875rem] transition-[background-color,color] duration-200 motion-reduce:transition-none',
                          isOpen ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-foreground',
                        )}
                      >
                        <Plus
                          size={20}
                          className={cn('transition-transform duration-200 motion-reduce:transition-none', isOpen && 'rotate-45')}
                        />
                      </span>
                    </button>

                    {(isOpen || closingIndex === item.originalIndex) && (
                      <div
                        id={`faq-answer-${item.originalIndex}`}
                        role="region"
                        aria-labelledby={`faq-btn-${item.originalIndex}`}
                        data-state={isOpen ? 'open' : 'closed'}
                        inert={!isOpen}
                        onTransitionEnd={(e) => {
                          if (e.target === e.currentTarget && !isOpen) setClosingIndex(null)
                        }}
                        onTransitionCancel={(e) => {
                          if (e.target === e.currentTarget && !isOpen) setClosingIndex(null)
                        }}
                        className={cn(
                          // Height animates via grid rows (0fr to 1fr), the CSS stand-in for
                          // height: auto. @starting-style (`starting:`) gives the mount its
                          // collapsed first frame; browsers without it just show the answer.
                          'grid transition-[grid-template-rows,opacity] duration-220 ease-[cubic-bezier(0,0,0.2,1)]',
                          hasToggled && 'starting:grid-rows-[0fr] starting:opacity-0',
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                          // No transition means @starting-style never applies: the answer just appears.
                          prefersReducedMotion && 'transition-none',
                          'motion-reduce:transition-none',
                        )}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <p className="max-w-[58ch] px-5 pb-7 pt-1 text-[1.125rem] leading-relaxed text-foreground/80 text-pretty sm:px-7">{item.answer}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
