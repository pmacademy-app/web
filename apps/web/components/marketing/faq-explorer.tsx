'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'

import { PageHead } from '@/components/marketing/site/page-parts'
import { SearchField } from '@/components/marketing/site/search-field'
import { BUTTON_PRIMARY, HAIRLINE_ROWS, LINK_TEXT } from '@/components/marketing/styles'
import { FAQ_ITEMS } from '@/config/content'
import { trackFAQExpand } from '@/lib/analytics'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'

interface FAQExplorerProps {
  /** Drawn here so the search field can sit in it. */
  header: { title: string; eyebrow?: string; lead: string }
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
      <PageHead eyebrow={header.eyebrow} title={header.title} lead={header.lead}>
        <SearchField label="Search questions" value={searchQuery} onChange={setSearchQuery} />
        <p role="status" className="sr-only">
          {searchQuery.trim() ? `${filteredItems.length} ${filteredItems.length === 1 ? 'question' : 'questions'} found.` : ''}
        </p>
      </PageHead>

      <div className="mx-auto w-full max-w-[920px] px-5 pt-14 md:px-10 md:pt-20">
          {filteredItems.length === 0 ? (
            <div>
              <p className="text-[1.1875rem] text-ink-muted">
                No question matches that. Try another word, or{' '}
                <Link href="/contact" className={LINK_TEXT}>
                  ask us
                </Link>
                .
              </p>
              <button type="button" onClick={() => setSearchQuery('')} className={cn(BUTTON_PRIMARY, 'mt-6')}>
                Reset search
              </button>
            </div>
          ) : (
            <div className={HAIRLINE_ROWS}>
              {filteredItems.map((item) => {
                const isOpen = openIndex === item.originalIndex

                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      id={`faq-btn-${item.originalIndex}`}
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${item.originalIndex}`}
                      onClick={() => toggleItem(item.originalIndex)}
                      className="flex min-h-[4.875rem] w-full items-center justify-between gap-6 py-4 text-left transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus motion-reduce:transition-none"
                    >
                      <span className="font-display text-[clamp(1.1875rem,1.6vw,1.4375rem)] font-semibold leading-snug tracking-[-0.022em] text-balance">
                        {item.question}
                      </span>
                      <Plus
                        size={22}
                        aria-hidden="true"
                        className={cn('shrink-0 text-primary transition-transform duration-200 motion-reduce:transition-none', isOpen && 'rotate-45')}
                      />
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
                          <p className="max-w-[40em] pb-7 pr-11 text-[1.125rem] leading-relaxed text-ink-muted text-pretty">{item.answer}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
      </div>
    </>
  )
}
