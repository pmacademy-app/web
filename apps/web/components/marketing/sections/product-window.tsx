'use client'

/**
 * The hero's product window: four real tabs (Base UI gives the roving focus, arrow keys
 * and ARIA) and a one-question quiz. Nothing switches by itself.
 *
 * The other panes and the lesson data arrive from the server, so no course files or
 * drawing code reach the browser.
 */

import { useState, type ReactNode } from 'react'
import { Tabs } from '@base-ui/react/tabs'

import { TrackedLink } from '@/components/marketing/tracked-link'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface SampleQuiz {
  question: string
  options: string[]
  correct: number
  explanation: string
}

interface ProductWindowProps {
  moduleTitle: string
  /** Module 1, in order. `slug` is set on the public samples only. */
  lessons: { title: string; slug: string | null }[]
  quiz: SampleQuiz | null
  lesson: ReactNode
  capstone: ReactNode
  portfolio: ReactNode
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

function Quiz({ quiz, answer, onAnswer }: { quiz: SampleQuiz; answer: number | null; onAnswer: (i: number) => void }) {
  return (
    <>
      <p className="text-[0.875rem] text-ink-muted">Quiz, question 1</p>
      <p className="mt-1.5 mb-[1.125rem] font-display text-[clamp(1.5625rem,2.5vw,2.125rem)] font-bold leading-[1.16] tracking-[-0.032em] text-balance md:mb-6">
        {quiz.question}
      </p>
      <div className="grid max-w-[37.5rem] gap-[0.5625rem]">
        {quiz.options.map((option, i) => {
          const right = answer !== null && i === quiz.correct
          const wrong = i === answer && !right
          return (
            <Button
              key={option}
              type="button"
              variant="ghost"
              aria-pressed={i === answer}
              onClick={() => onAnswer(i)}
              className={cn(
                'h-auto min-h-[3.25rem] w-full justify-start gap-3 whitespace-normal rounded-xl border border-border bg-surface px-[0.8125rem] py-[0.5625rem] text-left text-[0.96875rem] font-normal leading-[1.35] text-foreground hover:border-border-strong hover:bg-surface aria-pressed:text-foreground',
                right && 'border-brand bg-primary-soft hover:border-brand hover:bg-primary-soft',
                wrong && 'border-destructive bg-destructive/10 hover:border-destructive hover:bg-destructive/10',
              )}
            >
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-lg bg-surface-muted text-[0.8125rem] font-semibold',
                  right && 'bg-primary text-surface',
                  wrong && 'bg-destructive text-surface',
                )}
              >
                {'ABCD'[i]}
              </span>
              {option}
            </Button>
          )
        })}
      </div>
      <p aria-live="polite" className="mt-[1.125rem] max-w-[43em] text-[0.875rem] leading-normal text-ink-body">
        {answer === null
          ? null
          : `${answer === quiz.correct ? 'Correct.' : `Not quite, it is ${'ABCD'[quiz.correct]}.`} ${quiz.explanation}`}
      </p>
    </>
  )
}

export function ProductWindow({ moduleTitle, lessons, quiz, lesson, capstone, portfolio }: ProductWindowProps) {
  const [tab, setTab] = useState('capstone')
  const [answer, setAnswer] = useState<number | null>(null)

  const tabs = [
    { id: 'lesson', label: 'Lesson', pane: lesson },
    ...(quiz ? [{ id: 'quiz', label: 'Quiz', pane: <Quiz quiz={quiz} answer={answer} onAnswer={setAnswer} /> }] : []),
    { id: 'capstone', label: 'Capstone', pane: capstone },
    { id: 'portfolio', label: 'Portfolio', pane: portfolio },
  ]
  const onCapstone = tab === 'capstone'

  return (
    <Tabs.Root value={tab} onValueChange={(value) => setTab(String(value))}>
      <Tabs.List
        activateOnFocus
        aria-label="See the product"
        className="mt-10 mb-3 flex justify-center rounded-[1.0625rem] bg-foreground/40 p-[0.3125rem] md:mx-auto md:mt-[3.25rem] md:mb-[1.125rem] md:w-max md:gap-1"
      >
        {tabs.map(({ id, label }) => (
          <Tabs.Tab
            key={id}
            value={id}
            className={cn(
              'min-h-11 flex-1 cursor-pointer rounded-xl px-1 text-[0.875rem] font-semibold text-surface transition-[background-color,color,scale] duration-200 ease-out-quint hover:bg-surface/15 active:scale-[0.98] aria-selected:bg-surface aria-selected:text-foreground motion-reduce:transition-none motion-reduce:active:scale-100 md:flex-none md:px-[1.375rem] md:text-[0.96875rem]',
              // White on the sky strip; navy inside the selected white tab.
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface aria-selected:focus-visible:ring-inset aria-selected:focus-visible:ring-foreground',
            )}
          >
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>

      <div className="mx-auto max-w-[70rem] rounded-t-[1.25rem] bg-surface/30 px-1.5 pt-1.5 md:rounded-t-[1.625rem] md:px-[0.5625rem] md:pt-[0.5625rem]">
        <div className="flex min-h-[40rem] overflow-hidden rounded-t-[0.9375rem] bg-surface text-left text-foreground md:min-h-[34.625rem] md:rounded-t-[1.125rem]">
          <div
            className={cn(
              'w-[17.875rem] shrink-0 border-r border-border bg-surface-muted/60 pt-[1.875rem] pr-3.5 pl-[1.125rem] max-md:hidden',
              tab === 'portfolio' && 'hidden',
            )}
          >
            <p className="px-3 text-[0.875rem] text-ink-muted">Module 1</p>
            <p className="mb-[1.125rem] px-3 text-[1rem] font-semibold leading-[1.35]">{moduleTitle}</p>
            <ol>
              {lessons.map((item, i) => {
                const current = i === 0 && (tab === 'lesson' || tab === 'quiz')
                const row = cn(
                  'flex gap-2.5 rounded-[0.625rem] px-3 py-[0.4375rem] text-[0.90625rem] leading-[1.4] text-ink-body',
                  current && 'bg-primary-soft font-semibold text-foreground',
                )
                const content = (
                  <>
                    <span className="w-[1.125rem] shrink-0 tabular-nums text-ink-muted">{i + 1}</span>
                    {item.title}
                  </>
                )
                return (
                  <li key={item.title}>
                    {item.slug ? (
                      <TrackedLink
                        href={`/lessons/${item.slug}`}
                        event="sample_lesson_card_click"
                        args={{ lessonSlug: item.slug, position: i + 1 }}
                        prefetch={false}
                        className={cn(row, 'relative after:absolute after:inset-x-0 after:-inset-y-[5px] hover:bg-primary-soft', FOCUS)}
                      >
                        {content}
                      </TrackedLink>
                    ) : (
                      <span className={row}>{content}</span>
                    )}
                  </li>
                )
              })}
              <li
                className={cn(
                  'mt-1.5 rounded-[0.625rem] px-3 py-[0.4375rem] text-[0.90625rem] font-semibold text-ink-body',
                  onCapstone && 'bg-primary-soft text-foreground',
                )}
              >
                Capstone
              </li>
            </ol>
          </div>

          {tabs.map(({ id, pane }) => (
            <Tabs.Panel
              key={id}
              value={id}
              className={cn(
                'min-w-0 flex-1 animate-in px-5 py-[1.625rem] slide-in-from-bottom-2 duration-250 ease-out-quint motion-reduce:animate-none md:px-12 md:py-[2.375rem]',
                FOCUS,
                'focus-visible:ring-inset',
              )}
            >
              {pane}
            </Tabs.Panel>
          ))}
        </div>
      </div>
    </Tabs.Root>
  )
}
