/**
 * Capstone Business Logic & Utilities (Phase 3 Sprint 1)
 *
 * Pure validation and status calculation functions for module capstones.
 * Independent of database and UI state.
 */

import { CURRENT_CAPSTONE_VERSION, getCapstoneDefinition, type CapstoneDefinition } from '@/config/capstones'

export type CapstoneStatus = 'locked' | 'unlocked' | 'draft' | 'submitted' | 'reviewed'

/**
 * Phase 7 (7.3) — honest capstone review expectation.
 *
 * Capstone review is manual admin work with no staffed, guaranteed turnaround (there is no SLA the
 * operational workflow can currently promise, and `capstone_submissions` has no reviewer-assignment
 * or due-by machinery). The plan is explicit: "If no real SLA can be guaranteed … do not invent a
 * promise. Instead, make the UI expectation explicit and honest." So this copy sets an accurate
 * expectation rather than a deadline, and makes clear that submission is *already* complete and
 * valuable (portfolio + XP) whether or not a review lands — preventing the "I submitted my best
 * work and now nothing happens" failure. It is centralised so the submission modal, the workspace
 * and any notification copy stay consistent, and so a real SLA (if the business later commits to
 * one) is a one-line change here.
 */
export const CAPSTONE_REVIEW_EXPECTATION = {
  heading: 'What happens after you submit',
  /** The reassurance that submission stands on its own. */
  outcome:
    'Your deliverable is saved to your portfolio and your XP is awarded the moment you submit. Nothing else is required for it to count.',
  /** The honest turnaround statement — deliberately no guaranteed window. */
  reviewNote:
    'Capstone reviews are done manually by the Prodily team. We read every submission, but review timing is best-effort and not guaranteed, so there is no need to wait on feedback before moving to the next module.',
  /** Compact one-liner for tight surfaces. */
  short:
    'Saved to your portfolio and XP awarded immediately. Reviews are manual and best-effort, so there is no need to wait to keep learning.',
} as const

export interface CapstoneValidationResult {
  isValid: boolean
  wordCount: number
  characterCount: number
  minWordCount: number
  missingRequirements: string[]
  reason?: string
}

/** A line without its markdown marks, so a restyled template line still matches. */
function plainLine(line: string): string {
  return line
    .trim()
    .replace(/^(?:[-*+]|\d+\.)\s+/, '')
    .replace(/[*_\\`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Drops the lines that are still exactly as the template had them. */
function withoutTemplate(content: string, template: string): string {
  const given = new Set(template.split('\n').map(plainLine))
  return content
    .split('\n')
    // Code fences stay, or the block they close would run on.
    .filter((line) => line.trim().startsWith('```') || !given.has(plainLine(line)))
    .join('\n')
}

/**
 * Counts the words in a markdown text. With `template`, only the learner's own: lines that are
 * still as the template had them do not count.
 */
export function calculateCapstoneWordCount(
  content: string,
  template?: string
): { wordCount: number; characterCount: number } {
  if (!content) return { wordCount: 0, characterCount: 0 }

  // Strip markdown formatting symbols for accurate word count
  const plainText = (template ? withoutTemplate(content, template) : content)
    .replace(/#+\s+/g, '') // headers
    .replace(/\*+/g, '') // bold/italic
    .replace(/`{1,3}[^`]*`{1,3}/g, '') // code blocks
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links
    .replace(/\|/g, ' ') // table cells

  return {
    // A word has a letter or a digit in it, so table rules and lone dashes are not words.
    wordCount: plainText.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length,
    characterCount: content.length,
  }
}

/** Template lines that ask for something: a whole line in italics, or a [placeholder] (edition 1). */
const isGuidance = (line: string) => /^(?:-\s+)?\*[^*].*\*$/.test(line.trim()) || /\[[^\]]+\]/.test(line)

/** Guidance the learner has neither deleted nor replaced, as plain text. */
export function leftoverGuidance(content: string, definition: Pick<CapstoneDefinition, 'starterTemplate'>): string[] {
  const written = new Set(content.split('\n').map(plainLine))
  return definition.starterTemplate
    .split('\n')
    .filter(isGuidance)
    .map(plainLine)
    .filter((line) => written.has(line))
}

/**
 * The edition a capstone is written against. A row keeps its own, except a draft that is still
 * only the old template: nobody has worked on that, so it gets the current brief.
 */
export function resolveBriefVersion(
  moduleSlug: string,
  row: { status: string; brief_version?: number | null; content: string } | null | undefined
): number {
  if (!row) return CURRENT_CAPSTONE_VERSION
  const version = row.brief_version ?? 1
  if (version === CURRENT_CAPSTONE_VERSION || row.status !== 'draft') return version
  // Compared line by line, not by words: the word count skips code blocks, and work can sit in one.
  const template = getCapstoneDefinition(moduleSlug, version)?.starterTemplate ?? ''
  const given = new Set(template.split('\n').map(plainLine))
  const untouched = row.content.split('\n').every((line) => !plainLine(line) || given.has(plainLine(line)))
  return untouched ? CURRENT_CAPSTONE_VERSION : version
}

/**
 * The edition to store with `text`. A row that has its own edition keeps it. Otherwise the
 * headings decide: a tab opened before the new briefs came out still sends the old template.
 */
export function briefVersionForText(
  moduleSlug: string,
  row: Parameters<typeof resolveBriefVersion>[1],
  text: string
): number {
  const version = resolveBriefVersion(moduleSlug, row)
  if (row && version === (row.brief_version ?? 1)) return version
  const written = new Set(text.split('\n').map(plainLine))
  const headingsFrom = (edition: number) =>
    (getCapstoneDefinition(moduleSlug, edition)?.starterTemplate ?? '')
      .split('\n')
      .filter((line) => line.startsWith('#') && written.has(plainLine(line))).length
  return headingsFrom(1) > headingsFrom(CURRENT_CAPSTONE_VERSION) ? 1 : CURRENT_CAPSTONE_VERSION
}

/**
 * Validates capstone submission text against module requirements.
 */
export function validateCapstoneSubmission(
  moduleSlug: string,
  content: string,
  briefVersion: number = CURRENT_CAPSTONE_VERSION
): CapstoneValidationResult {
  const def = getCapstoneDefinition(moduleSlug, briefVersion)
  const minWords = def?.minWordCount ?? 250

  const { wordCount, characterCount } = calculateCapstoneWordCount(content, def?.starterTemplate)
  const missingRequirements: string[] = []

  if (wordCount < minWords) {
    missingRequirements.push(`Minimum ${minWords} words required (currently ${wordCount} words of your own).`)
  }

  const leftover = def ? leftoverGuidance(content, def) : []
  if (leftover.length > 0) {
    const shown = leftover.slice(0, 3).map((line) => `"${line.length > 80 ? `${line.slice(0, 77)}...` : line}"`)
    const more = leftover.length - shown.length
    missingRequirements.push(
      `Template guidance is still in your work: ${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}. Delete each line or replace it with your own words.`
    )
  }

  // Check key headings if defined in starter template
  if (def?.requirements) {
    for (const req of def.requirements) {
      // Check if content mentions key requirement terms (case-insensitive)
      const term = req.label.toLowerCase().replace(/[^a-z0-9]/g, ' ')
      const mainWords = term.split(' ').filter((w) => w.length > 3)
      if (mainWords.length > 0) {
        const matches = mainWords.some((w) => content.toLowerCase().includes(w))
        if (!matches) {
          missingRequirements.push(`Missing section or mention of "${req.label}".`)
        }
      }
    }
  }

  const isValid = missingRequirements.length === 0

  return {
    isValid,
    wordCount,
    characterCount,
    minWordCount: minWords,
    missingRequirements,
    reason: isValid ? undefined : missingRequirements.join(' '),
  }
}

/**
 * Evaluates the status of a capstone submission based on submission row and module completed lessons count.
 *
 * `requiredLessons` is the eligibility gate. It defaults to 8 (the plan-authoritative control
 * value, so every existing caller and test keeps its exact behaviour) but is parametrised for the
 * Phase 7 threshold experiment: the treatment cohort passes a lower value resolved server-side
 * from `lib/capstone-threshold-experiment.ts`. UI and server enforcement therefore share one gate
 * and cannot drift.
 */
export function deriveCapstoneStatus(
  submissionStatus?: string | null,
  moduleLessonsCompleted: number = 0,
  requiredLessons: number = 8
): CapstoneStatus {
  if (submissionStatus === 'submitted') return 'submitted'
  if (submissionStatus === 'reviewed') return 'reviewed'
  if (submissionStatus === 'draft') return 'draft'

  // Capstone is unlocked once the learner has completed at least `requiredLessons` of the
  // module's lessons.
  if (moduleLessonsCompleted >= requiredLessons) {
    return 'unlocked'
  }

  return 'locked'
}

export interface CapstoneTransitionResult {
  allowed: boolean
  reason?: string
}

export type CapstoneReviewAction = 'approve' | 'reject' | 'request_changes'

export interface CapstoneTransitionOptions {
  lastReviewAction?: CapstoneReviewAction | null
  reviewAction?: CapstoneReviewAction | null
}

/**
 * Resolves the most recent review action from review_history or legacy visibility flag.
 */
export function getLatestReviewAction(submission: {
  review_history?: unknown | null
  is_public?: boolean | null
}): CapstoneReviewAction | null {
  if (Array.isArray(submission.review_history) && submission.review_history.length > 0) {
    const last = submission.review_history[submission.review_history.length - 1] as Record<string, unknown> | null
    if (last && typeof last.action === 'string') {
      if (last.action === 'approve' || last.action === 'reject' || last.action === 'request_changes') {
        return last.action
      }
    }
  }
  if (submission.is_public === true) {
    return 'approve'
  }
  if (submission.is_public === false) {
    return 'reject'
  }
  return null
}

/**
 * Validates whether a capstone status transition is permitted for a given actor.
 * Prevents illegal state transitions such as reverting submitted capstones to draft
 * or non-admins marking submissions as reviewed.
 *
 * A reviewed capstone can always be sent again: after changes were asked for, after a rejection,
 * and to improve work that was approved. One whose review is unknown cannot.
 */
export function validateCapstoneTransition(
  currentStatus: string | null | undefined,
  targetStatus: string,
  actor: 'learner' | 'admin',
  options?: CapstoneTransitionOptions | CapstoneReviewAction | null
): CapstoneTransitionResult {
  const normCurrent = currentStatus ? currentStatus.toLowerCase().trim() : 'unlocked'
  const normTarget = targetStatus.toLowerCase().trim()

  const reviewAction: CapstoneReviewAction | null =
    typeof options === 'string'
      ? options
      : options?.lastReviewAction ?? options?.reviewAction ?? null

  if (actor === 'learner') {
    // Learners can only move to 'draft' or 'submitted'
    if (normTarget === 'draft') {
      if (normCurrent === 'submitted' || normCurrent === 'reviewed') {
        return {
          allowed: false,
          reason: 'Cannot revert a submitted or reviewed capstone back to draft.',
        }
      }
      return { allowed: true }
    }

    if (normTarget === 'submitted') {
      if (normCurrent === 'reviewed') {
        return reviewAction
          ? { allowed: true }
          : { allowed: false, reason: 'Cannot resubmit an already reviewed capstone.' }
      }
      return { allowed: true }
    }

    return {
      allowed: false,
      reason: `Learners cannot transition capstone to "${targetStatus}".`,
    }
  }

  if (actor === 'admin') {
    if (normTarget === 'reviewed') {
      if (normCurrent === 'draft') {
        return {
          allowed: false,
          reason: 'Cannot review a draft capstone that has not been submitted.',
        }
      }
      return { allowed: true }
    }

    if (normTarget === 'draft') {
      // Admin can reset a submission back to draft for learner revisions
      return { allowed: true }
    }

    return {
      allowed: false,
      reason: `Admins cannot transition capstone to "${targetStatus}".`,
    }
  }

  return { allowed: false, reason: 'Invalid actor specified.' }
}
