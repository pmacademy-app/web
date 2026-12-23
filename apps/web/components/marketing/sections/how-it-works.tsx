import type { ReactNode } from 'react'
import { ArrowRight, Check } from 'lucide-react'

import { SampleLessonCell } from '@/components/marketing/sections/sample-lesson'
import { CapstoneDoc } from '@/components/marketing/site/capstone-doc'
import { SkillRadarMini } from '@/components/marketing/site/skill-radar-mini'
import {
  ARROW_NUDGE,
  BOX,
  BOX_HEAD,
  BOX_WRAP,
  CARD_TITLE,
  CELL,
  CELL_GRID,
  EYEBROW,
  LINK_QUIET,
  SCROLL_OFFSET,
  SECTION_GAP,
  SECTION_TITLE,
  SHADOW_PAPER,
  THUMB,
  skillAccent,
} from '@/components/marketing/styles'
import { TrackedLink, type TrackedLinkEvent } from '@/components/marketing/tracked-link'
import { SKILL_RADAR_DEMO } from '@/config/content'
import { fetchCompiledLesson } from '@/lib/lesson-loader'
import { cn } from '@/lib/utils'

/**
 * How you learn: read, recall, apply, retain, plus the skill radar and the sample lessons.
 *
 * Server component. The read, recall and retain pictures quote compiled Lesson 1 content
 * (its opening line, one quiz question, one flashcard), so what a visitor sees is what
 * the lesson contains. If the lesson is missing, each picture falls back to its title.
 * The pictures are decorative and hidden from assistive technology; the heading of each
 * cell carries the meaning.
 */
const LESSON_ONE_ID = 'les_zoyq8a'

/** Third question of Lesson 1: the shortest options, so it stays readable at this size. */
const QUIZ_INDEX = 2

/** Inline markdown to plain text; dashes become commas so none reaches the page. */
function toPlainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

async function loadLesson() {
  const lesson = await fetchCompiledLesson(LESSON_ONE_ID)
  const find = (type: string) => lesson?.blocks.find((b) => b.type === type)
  const opening = find('paragraph')?.text
  const question = find('quiz')?.questions?.[QUIZ_INDEX]
  const card = find('flashcardDeck')?.cards?.[1]
  return {
    title: lesson?.title ?? 'What is Product Management?',
    minutes: lesson?.estimatedReadingTime,
    opening: typeof opening === 'string' ? toPlainText(opening) : null,
    quiz: question
      ? { question: toPlainText(question.question), options: question.options.map(toPlainText), correct: question.correctAnswer }
      : null,
    card: card?.front ? toPlainText(card.front) : null,
  }
}

/** A piece of the product, cropped by the bottom edge of its picture area. */
function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mx-4 mt-5 min-h-full rounded-2xl bg-surface p-4 sm:mx-6 sm:mt-6 sm:p-5', SHADOW_PAPER, className)}>
      {children}
    </div>
  )
}

interface FeatureCellProps {
  skill: string
  title: string
  picture: ReactNode
  href: string
  label: string
  tracking: TrackedLinkEvent
  section?: string
}

function FeatureCell({ skill, title, picture, href, label, tracking, section }: FeatureCellProps) {
  return (
    <article data-home-section={section} className={cn(CELL, 'flex flex-col')}>
      <div aria-hidden="true" className={THUMB} style={skillAccent(skill)}>
        {picture}
      </div>
      <h3 className={cn(CARD_TITLE, 'mt-5')}>{title}</h3>
      <TrackedLink href={href} {...tracking} className={cn(LINK_QUIET, 'mt-1 self-start')}>
        {label}
        <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
      </TrackedLink>
    </article>
  )
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export async function HowItWorksSection() {
  const lesson = await loadLesson()

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      data-home-section="how-it-works"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={BOX_WRAP}>
        <div className={BOX}>
          <div className={BOX_HEAD}>
            <div>
              <p className={EYEBROW}>How you learn</p>
              <h2 id="how-it-works-heading" className={cn(SECTION_TITLE, 'mt-3')}>
                Read, recall, apply, retain
              </h2>
            </div>
          </div>

          <div className={CELL_GRID}>
            <FeatureCell
              skill="discovery"
              title="Read a concept, explained plainly"
              href="/lessons/lesson-001"
              label="Read a sample lesson"
              tracking={{ event: 'home_secondary_cta_click', args: { location: 'how_it_works', target: 'sample_lesson' } }}
              picture={
                <Sheet>
                  <p className="text-[0.8125rem] text-ink-muted">Lesson 1{lesson.minutes ? `, ${lesson.minutes} min read` : ''}</p>
                  <p className="mt-1.5 font-display text-[1.25rem] font-extrabold tracking-[-0.025em] text-foreground">{lesson.title}</p>
                  {lesson.opening ? (
                    <p className="mt-2.5 line-clamp-4 text-body-sm leading-relaxed text-ink-muted">{lesson.opening}</p>
                  ) : null}
                </Sheet>
              }
            />
            <FeatureCell
              skill="strategy"
              title="Recall it with quizzes that explain every answer"
              href="/lessons/lesson-001"
              label="See a lesson"
              tracking={{ event: 'home_secondary_cta_click', args: { location: 'how_it_works', target: 'sample_lesson' } }}
              picture={
                <Sheet>
                  <p className="font-display text-body font-extrabold leading-snug tracking-[-0.02em] text-foreground">
                    {lesson.quiz?.question ?? 'Scenario question'}
                  </p>
                  <ul className="mt-3 grid gap-1.5">
                    {/* The right answer first, so it is never the one cropped by the edge. */}
                    {(lesson.quiz?.options ?? [])
                      .map((option, i) => ({ option, correct: i === lesson.quiz?.correct }))
                      .sort((a, b) => Number(b.correct) - Number(a.correct))
                      .map(({ option, correct }) => (
                        <li
                          key={option}
                          className={cn(
                            'flex min-h-9 items-center gap-2 rounded-[0.625rem] px-3 text-[0.875rem] leading-snug font-medium',
                            correct ? 'bg-[var(--skill)] text-surface' : 'bg-surface-muted text-foreground',
                          )}
                        >
                          {option}
                          {correct ? <Check size={15} strokeWidth={3} /> : null}
                        </li>
                      ))}
                  </ul>
                </Sheet>
              }
            />
            <FeatureCell
              skill="growth"
              title="Apply it in a capstone you keep"
              href="/curriculum"
              label="See every module"
              tracking={{ event: 'home_secondary_cta_click', args: { location: 'how_it_works', target: 'curriculum' } }}
              picture={<CapstoneDoc n={5} className={cn('ml-5 mt-6 w-[24rem] sm:ml-7 sm:mt-7', SHADOW_PAPER)} />}
            />
            <FeatureCell
              skill="leadership"
              title="Retain it with reviews that come back in time"
              href="/frameworks"
              label="Look up a framework"
              tracking={{ event: 'home_secondary_cta_click', args: { location: 'how_it_works', target: 'frameworks' } }}
              picture={
                <Sheet>
                  <p className="font-display text-[1.25rem] font-extrabold tracking-[-0.025em] text-foreground">Review due today</p>
                  <div className="mt-3.5 flex justify-between gap-1">
                    {WEEK.map((day, i) => (
                      <span key={day} className="grid justify-items-center gap-1.5 text-caption text-ink-muted">
                        <span
                          className={cn(
                            'grid size-8 place-items-center rounded-full',
                            i < 4 && 'bg-[var(--skill)] text-surface',
                            i === 4 && 'border-2 border-[var(--skill)]',
                            i > 4 && 'bg-surface-muted',
                          )}
                        >
                          {i < 4 ? <Check size={14} strokeWidth={3} /> : null}
                        </span>
                        {day}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3.5 max-w-[17rem] text-body-sm leading-normal text-ink-muted">
                    {lesson.card ?? 'A question from a lesson you finished.'}
                  </p>
                </Sheet>
              }
            />
            <FeatureCell
              section="skill-radar"
              skill="design"
              title="See where you are strong"
              href="/#portfolio"
              label="See the portfolio"
              tracking={{ event: 'home_secondary_cta_click', args: { location: 'how_it_works', target: 'portfolio' } }}
              picture={
                <div className="grid h-full place-items-center p-2">
                  <SkillRadarMini values={SKILL_RADAR_DEMO.after} className="h-full w-auto" />
                </div>
              }
            />
            <SampleLessonCell />
          </div>
        </div>
      </div>
    </section>
  )
}
