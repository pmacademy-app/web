/**
 * Capstone Database Operations Service (Phase 3 Sprint 1)
 *
 * Handles server-side queries and mutations for `capstone_submissions` and `reflections`.
 * Ensures authorization security, idempotency of XP awards (150 XP),
 * streak updates, and module progress synchronization.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/lib/supabase'
import {
  getAllCapstoneDefinitions,
  getCapstoneDefinition,
  getCurriculumModuleForCapstone,
} from '@/config/capstones'
import {
  deriveCapstoneStatus,
  getLatestReviewAction,
  briefVersionForText,
  resolveBriefVersion,
  validateCapstoneSubmission,
  validateCapstoneTransition,
  type CapstoneStatus,
} from '@/lib/capstones/capstones'
import { awardXp, hasXpEvent } from '@/lib/xp/xp-service'
import { getRuntimeXpValues } from '@/lib/xp/xp'
import { updateUserStreak } from '@/lib/streaks/streaks-db'

import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { PublicError } from '@/lib/errors/public-error'
import {
  CONTROL_REQUIRED_LESSONS,
  getCapstoneThresholdConfig,
  getCapstoneThresholdVariant,
  getRequiredLessonsForVariant,
  type CapstoneThresholdVariant,
} from '@/lib/capstone-threshold-experiment'

/**
 * Resolves the capstone eligibility gate (required completed lessons) for a learner, applying the
 * Phase 7 threshold experiment server-side.
 *
 * When the experiment flag is OFF (the default, and every test/prod baseline) this returns the
 * unchanged control gate WITHOUT issuing any query — so existing behaviour and existing test
 * mocks are untouched. Only when the flag is enabled does it read `users.created_at` to place the
 * learner in a deterministic, stable variant; any read failure falls back to control, so the gate
 * can never fail *open* to a lower threshold by accident.
 */
export async function resolveCapstoneThreshold(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{ requiredLessons: number; variant: CapstoneThresholdVariant }> {
  const config = getCapstoneThresholdConfig()
  if (!config.enabled) {
    return { requiredLessons: CONTROL_REQUIRED_LESSONS, variant: 'control' }
  }

  try {
    const { data } = await supabase
      .from('users')
      .select('created_at')
      .eq('id', userId)
      .maybeSingle()
    const createdAt = (data as { created_at?: string | null } | null)?.created_at ?? null
    const variant = getCapstoneThresholdVariant({ id: userId, createdAt }, config)
    return { requiredLessons: getRequiredLessonsForVariant(variant, config), variant }
  } catch (err) {
    console.warn('[capstones-db] Threshold variant resolution failed; defaulting to control:', err)
    return { requiredLessons: CONTROL_REQUIRED_LESSONS, variant: 'control' }
  }
}

type CapstoneSubmissionRow = Database['public']['Tables']['capstone_submissions']['Row']
type ReflectionRow = Database['public']['Tables']['reflections']['Row']

export interface ModuleCapstoneOverviewItem {
  moduleSlug: string
  moduleNumber: number
  moduleTitle: string
  capstoneTitle: string
  deliverableType: string
  estimatedHours: string
  status: CapstoneStatus
  submission: CapstoneSubmissionRow | null
  lessonsCompleted: number
  totalLessons: number
  /** Completed lessons required for eligibility (8 control / lower under the Phase 7 treatment). */
  requiredLessons: number
  unlocked: boolean
}

/**
 * Fetches the overview status of capstones across all 9 modules for a user.
 * Evaluates completion and unlock states from authoritative per-module lesson progress.
 */
export async function getModuleCapstonesOverview(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<ModuleCapstoneOverviewItem[]> {
  const definitions = getAllCapstoneDefinitions()

  // Resolve the Phase 7 eligibility gate once for this learner (control 8-of-10 by default).
  const { requiredLessons } = await resolveCapstoneThreshold(supabase, userId)

  // 1. Fetch user's capstone submissions
  const { data: submissions, error: subError } = await supabase
    .from('capstone_submissions')
    .select('*')
    .eq('user_id', userId)

  if (subError) {
    console.error('[capstones-db] Error fetching capstone submissions:', subError)
  }

  // 2. Fetch user's completed lesson progress to calculate unlock state
  const { data: progressRows, error: progError } = await supabase
    .from('user_lesson_progress')
    .select('lesson_id, status')
    .eq('user_id', userId)
    .eq('status', 'completed')

  if (progError) {
    console.error('[capstones-db] Error fetching lesson progress:', progError)
  }

  // Map submissions by module_slug
  const submissionMap = new Map<string, CapstoneSubmissionRow>()
  if (submissions) {
    for (const sub of submissions) {
      // Keep newest if multiple
      const existing = submissionMap.get(sub.module_slug)
      if (!existing || new Date(sub.submitted_at) > new Date(existing.submitted_at)) {
        submissionMap.set(sub.module_slug, sub)
      }
    }
  }

  // Set of completed lesson IDs for exact matching
  const completedLessonIds = new Set(progressRows?.map((p) => p.lesson_id) || [])

  return definitions.map((def) => {
    const sub = submissionMap.get(def.moduleSlug) ?? null
    // The edition the work was written against names it.
    const brief = getCapstoneDefinition(def.moduleSlug, resolveBriefVersion(def.moduleSlug, sub)) ?? def

    const moduleLessonIds = getLessonIdsForModule(getCurriculumModuleForCapstone(def.moduleSlug))
    const totalLessons = moduleLessonIds.length > 0 ? moduleLessonIds.length : 10
    const lessonsCompleted = moduleLessonIds.length > 0
      ? moduleLessonIds.filter((id) => completedLessonIds.has(id)).length
      : 0
    
    let status: CapstoneStatus = 'locked'
    if (sub) {
      status = deriveCapstoneStatus(sub.status, lessonsCompleted, requiredLessons)
    } else if (lessonsCompleted >= requiredLessons) {
      status = 'unlocked'
    } else {
      status = 'locked'
    }

    return {
      moduleSlug: def.moduleSlug,
      moduleNumber: def.moduleNumber,
      moduleTitle: def.moduleTitle,
      capstoneTitle: brief.title,
      deliverableType: brief.deliverableType,
      estimatedHours: brief.estimatedHours,
      status,
      submission: sub,
      lessonsCompleted,
      totalLessons,
      requiredLessons,
      unlocked: status !== 'locked',
    }
  })
}

/**
 * Loads capstone submission/draft and associated reflection for a specific module.
 */
export async function loadCapstoneSubmission(
  supabase: SupabaseClient<Database>,
  userId: string,
  moduleSlug: string
): Promise<{
  submission: CapstoneSubmissionRow | null
  reflection: ReflectionRow | null
  status: CapstoneStatus
  lessonsCompleted: number
  totalLessons: number
  requiredLessons: number
}> {
  const { data: submissions, error: subError } = await supabase
    .from('capstone_submissions')
    .select('*')
    .eq('user_id', userId)
    .eq('module_slug', moduleSlug)
    .order('submitted_at', { ascending: false })
    .limit(1)

  if (subError) throw subError
  const submission = submissions && submissions.length > 0 ? submissions[0] : null

  // Fetch capstone reflection (keyed by `capstone-${moduleSlug}`)
  const reflectionKey = `capstone-${moduleSlug}`
  const { data: reflections, error: refError } = await supabase
    .from('reflections')
    .select('*')
    .eq('user_id', userId)
    .eq('lesson_id', reflectionKey)
    .limit(1)

  if (refError) {
    console.warn('[capstones-db] Non-fatal error loading capstone reflection:', refError)
  }

  const reflection = reflections && reflections.length > 0 ? reflections[0] : null

  // Authoritatively derive capstone status based on module lesson completion
  const moduleLessonIds = getLessonIdsForModule(getCurriculumModuleForCapstone(moduleSlug))
  const totalLessons = moduleLessonIds.length > 0 ? moduleLessonIds.length : 10
  let lessonsCompleted = 0
  if (moduleLessonIds.length > 0) {
    const { data: progressRows } = await supabase
      .from('user_lesson_progress')
      .select('lesson_id, status')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .in('lesson_id', moduleLessonIds)
    lessonsCompleted = progressRows?.length ?? 0
  }

  const { requiredLessons } = await resolveCapstoneThreshold(supabase, userId)
  const status = deriveCapstoneStatus(submission?.status ?? null, lessonsCompleted, requiredLessons)

  return {
    submission,
    reflection,
    status,
    lessonsCompleted,
    totalLessons,
    requiredLessons,
  }
}

/** The row changed state between the read and the write, so nothing was written. */
function capstoneChangedElsewhere() {
  return new PublicError(
    'This capstone changed in another tab, so this text was not saved to your account. Copy anything you want to keep, then reload.',
    { status: 409, code: 'INVALID_STATE' }
  )
}

/**
 * Saves or updates a draft capstone submission. On a reviewed capstone the text goes to
 * `revision_content`, so the reviewed (or approved) version stays as it is until the learner sends
 * the new one.
 */
export async function saveDraftAction(
  supabase: SupabaseClient<Database>,
  userId: string,
  moduleSlug: string,
  content: string
): Promise<{ success: boolean; submission: CapstoneSubmissionRow }> {
  // Check for existing draft or submission
  const { data: existingList, error: readError } = await supabase
    .from('capstone_submissions')
    .select('*')
    .eq('user_id', userId)
    .eq('module_slug', moduleSlug)
    .order('submitted_at', { ascending: false })
    .limit(1)
  // An unread row is not a missing row: carrying on would add a second one.
  if (readError) throw readError

  const existing = existingList && existingList.length > 0 ? existingList[0] : null

  // If creating new draft (no existing row), ensure the module is unlocked. The gate is the
  // Phase 7 threshold resolved server-side (control 8-of-10 by default; lower under treatment) —
  // never a client-supplied value, so visibility can never grant submission access.
  if (!existing) {
    const moduleLessonIds = getLessonIdsForModule(getCurriculumModuleForCapstone(moduleSlug))
    let lessonsCompleted = 0
    if (moduleLessonIds.length > 0) {
      const { data: progressRows } = await supabase
        .from('user_lesson_progress')
        .select('lesson_id, status')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .in('lesson_id', moduleLessonIds)
      lessonsCompleted = progressRows?.length ?? 0
    }
    const { requiredLessons } = await resolveCapstoneThreshold(supabase, userId)
    if (lessonsCompleted < requiredLessons) {
      throw new PublicError(`Cannot save draft. Capstone is locked until at least ${requiredLessons} lessons in this module are completed (currently ${lessonsCompleted}/10 completed).`, { status: 403, code: 'CAPSTONE_LOCKED' })
    }
  }

  if (existing?.status === 'submitted') {
    throw new PublicError(
      'This capstone was already submitted, probably in another tab. This text was not saved to your account. Copy anything you want to keep, then reload.',
      { status: 409, code: 'INVALID_STATE' }
    )
  }

  if (existing?.status === 'reviewed') {
    if (!getLatestReviewAction(existing)) {
      throw new PublicError(
        'This capstone was already reviewed and can no longer be edited. This text was not saved to your account. Copy anything you want to keep, then reload.',
        { status: 409, code: 'INVALID_STATE' }
      )
    }
    const { data: revised, error: revisionError } = await supabase
      .from('capstone_submissions')
      .update({ revision_content: content })
      .eq('id', existing.id)
      .eq('status', existing.status)
      .select()
      .maybeSingle()

    if (revisionError) throw revisionError
    if (!revised) throw capstoneChangedElsewhere()
    return { success: true, submission: revised }
  }

  // Validate state transition
  const transition = validateCapstoneTransition(existing?.status, 'draft', 'learner')
  if (!transition.allowed) {
    throw new PublicError(transition.reason || 'Cannot modify capstone in current state.', { status: 409, code: 'INVALID_STATE' })
  }

  const now = new Date().toISOString()
  let result: CapstoneSubmissionRow

  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from('capstone_submissions')
      .update({
        content,
        status: 'draft',
        submitted_at: now,
        brief_version: briefVersionForText(moduleSlug, existing, content),
      })
      .eq('id', existing.id)
      // Still a draft: a submit that landed after the read above must not be undone.
      .eq('status', existing.status)
      .select()
      .maybeSingle()

    if (updateError) throw updateError
    if (!updated) throw capstoneChangedElsewhere()
    result = updated
  } else {
    const { data: inserted, error: insertError } = await supabase
      .from('capstone_submissions')
      .insert({
        user_id: userId,
        module_slug: moduleSlug,
        brief_version: briefVersionForText(moduleSlug, null, content),
        content,
        status: 'draft',
        is_public: false,
        submitted_at: now,
      })
      .select()
      .single()

    if (insertError) throw insertError
    result = inserted!
  }

  return { success: true, submission: result }
}

const REFLECTION_NOT_SAVED =
  ' Your reflection was not saved. Copy it from the box below if you want to keep it.'

/** Saves the note sent with a capstone. False when there was one and it could not be stored. */
async function saveCapstoneReflection(
  supabase: SupabaseClient<Database>,
  userId: string,
  moduleSlug: string,
  content: string | undefined,
  isPublic: boolean
): Promise<boolean> {
  if (!content?.trim()) return true

  const lessonId = `capstone-${moduleSlug}`
  const { data: stored, error: readError } = await supabase
    .from('reflections')
    .select('id')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .limit(1)

  let error = readError
  if (!error) {
    const write =
      stored && stored.length > 0
        ? await supabase.from('reflections').update({ content, is_public: isPublic }).eq('id', stored[0].id)
        : await supabase.from('reflections').insert({ user_id: userId, lesson_id: lessonId, content, is_public: isPublic })
    error = write.error
  }
  if (error) console.error(`[capstones-db] Failed to save capstone reflection for ${moduleSlug}:`, error)
  return !error
}

/**
 * Submits a capstone, validates requirements, awards 150 XP (idempotently),
 * saves reflection, and locks submission.
 */
export async function submitCapstoneAction(
  supabase: SupabaseClient<Database>,
  userId: string,
  moduleSlug: string,
  content: string,
  reflectionContent?: string,
  reflectionIsPublic: boolean = false,
  isPublic?: boolean
): Promise<{
  success: boolean
  submission: CapstoneSubmissionRow
  xpEarned: number
  message?: string
  reflectionSaved?: boolean
}> {
  // 1. Fetch existing row to preserve or update
  const { data: existingList, error: readError } = await supabase
    .from('capstone_submissions')
    .select('*')
    .eq('user_id', userId)
    .eq('module_slug', moduleSlug)
    .order('submitted_at', { ascending: false })
    .limit(1)
  // An unread row is not a missing row: carrying on would add a second one.
  if (readError) throw readError

  const existing = existingList && existingList.length > 0 ? existingList[0] : null

  // 2. Idempotent duplicate submission protection. Only the same text is a repeat: different text
  // (a second tab) was not submitted, and saying otherwise would lose it.
  if (existing && existing.status === 'submitted') {
    if (existing.content !== content) {
      throw new PublicError(
        'This capstone was already submitted, probably from another tab, with different text. This text was not submitted. It is still on this screen: copy it before you reload.',
        { status: 409, code: 'INVALID_STATE' }
      )
    }
    // The first answer may have been lost, and the reflection edited since: save it here too.
    const reflectionSaved = await saveCapstoneReflection(supabase, userId, moduleSlug, reflectionContent, reflectionIsPublic)
    return {
      success: true,
      submission: existing,
      xpEarned: 0,
      message: 'Capstone already submitted.' + (reflectionSaved ? '' : REFLECTION_NOT_SAVED),
      reflectionSaved,
    }
  }

  // 3. If creating new submission, ensure the module is unlocked. Same server-resolved Phase 7
  // gate as the draft path — the eligibility threshold is authoritative here and cannot be
  // bypassed by a direct API request from an ineligible learner.
  if (!existing) {
    const moduleLessonIds = getLessonIdsForModule(getCurriculumModuleForCapstone(moduleSlug))
    let lessonsCompleted = 0
    if (moduleLessonIds.length > 0) {
      const { data: progressRows } = await supabase
        .from('user_lesson_progress')
        .select('lesson_id, status')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .in('lesson_id', moduleLessonIds)
      lessonsCompleted = progressRows?.length ?? 0
    }
    const { requiredLessons } = await resolveCapstoneThreshold(supabase, userId)
    if (lessonsCompleted < requiredLessons) {
      throw new PublicError(`Cannot submit capstone. You must complete at least ${requiredLessons} lessons in this module first (currently ${lessonsCompleted}/10 completed).`, { status: 403, code: 'CAPSTONE_LOCKED' })
    }
  }

  // 4. Fetch user to check portfolio privacy setting (mock-safe fallback)
  let userEmail = ''
  let userName = 'Learner'
  /**
   * Whether the privacy setting was actually read — deliberately separate from its
   * value.
   *
   * These were one nullable variable until this fix, which made "the learner is
   * public", "the learner opted out" and "we could not find out" indistinguishable
   * in the wrong direction: an unread setting fell through to the `true` default
   * below and published the artifact. See the gate after this block.
   */
  let portfolioPrivacyKnown = false
  let isPortfolioPublic = true

  try {
    const userQuery = supabase.from('users')
      ?.select?.('email, name, is_portfolio_public')
      ?.eq?.('id', userId)

    interface UserRecord {
      email: string
      name: string | null
      is_portfolio_public: boolean | null
    }

    let queryRes: { data: UserRecord | null } | null = null
    if (userQuery && typeof userQuery.maybeSingle === 'function') {
      queryRes = await userQuery.maybeSingle()
    } else if (userQuery && typeof userQuery.single === 'function') {
      queryRes = await userQuery.single()
    }

    if (queryRes?.data) {
      userEmail = queryRes.data.email || ''
      userName = queryRes.data.name || 'Learner'
      portfolioPrivacyKnown = true
      // A NULL column means "never set", which the rest of the app reads as public
      // (`is_portfolio_public ?? true` in portfolio-db and badges-db). That
      // convention is preserved — only an *unread* setting is treated as unknown.
      isPortfolioPublic = queryRes.data.is_portfolio_public ?? true
    }
  } catch (privacyReadError) {
    // Swallowed but no longer silent. The read failing now changes the outcome, so
    // it must leave a trace; before this fix it was discarded and the artifact was
    // published anyway.
    console.error(
      '[capstones-db] Portfolio privacy could not be read; capstone will not be published:',
      privacyReadError
    )
  }

  if (!portfolioPrivacyKnown) {
    console.warn(
      '[capstones-db] No portfolio privacy row for this learner; defaulting the capstone to private.'
    )
  }

  // Authoritatively derive is_public:
  // 1. Master privacy gate: unless the learner's portfolio is CONFIRMED public, the
  //    artifact is never marked public. The gate used to test `=== false`, so an
  //    unreadable or missing `users` row left the setting null, missed the gate, and
  //    fell through to the `true` default — publishing the capstone of a learner who
  //    may have opted out. A privacy control that fails open is worse than one that
  //    refuses, so this fails closed: unknown is treated as private.
  // 2. Individual privacy control: when the portfolio is public, respect the
  //    learner's explicit opt-in/opt-out choice.
  // 3. Default: true when the portfolio is confirmed public and no choice was made.
  let effectiveIsPublic: boolean
  if (!portfolioPrivacyKnown || !isPortfolioPublic) {
    effectiveIsPublic = false
  } else if (typeof isPublic === 'boolean') {
    effectiveIsPublic = isPublic
  } else {
    effectiveIsPublic = true
  }

  // 5. Validate submission content
  const briefVersion = briefVersionForText(moduleSlug, existing, content)
  const validation = validateCapstoneSubmission(moduleSlug, content, briefVersion)
  if (!validation.isValid) {
    throw new PublicError(validation.reason || 'Submission requirements not met.', { status: 400, code: 'VALIDATION' })
  }

  // 6. Validate transition
  const lastAction = existing ? getLatestReviewAction(existing) : null
  const transition = validateCapstoneTransition(existing?.status, 'submitted', 'learner', lastAction)
  if (!transition.allowed) {
    throw new PublicError(transition.reason || 'Cannot submit capstone in current state.', { status: 409, code: 'INVALID_STATE' })
  }

  const now = new Date().toISOString()
  let result: CapstoneSubmissionRow

  if (existing) {
    const isResubmission = existing.status === 'reviewed'
    const nextRevisionCount = isResubmission
      ? (existing.revision_count ?? 0) + 1
      : (existing.revision_count ?? 0)

    const updatePayload: Database['public']['Tables']['capstone_submissions']['Update'] = {
      content,
      status: 'submitted',
      is_public: effectiveIsPublic,
      submitted_at: now,
      revision_count: nextRevisionCount,
      brief_version: briefVersion,
    }

    if (isResubmission) {
      updatePayload.revision_content = null
      const history: Json[] = Array.isArray(existing.review_history) ? [...existing.review_history] : []
      const alreadyInHistory = history.some(
        // Compared as dates: the entry ends in Z, the column reads back with +00:00.
        (h) => Date.parse(String((h as Record<string, unknown>)?.reviewed_at)) === Date.parse(String(existing.reviewed_at))
      )
      if (!alreadyInHistory && existing.reviewed_at) {
        history.push({
          action: lastAction,
          scores: existing.review_scores,
          feedback: existing.review_feedback,
          reviewed_at: existing.reviewed_at,
          reviewed_by: existing.reviewed_by,
          submitted_at: existing.submitted_at,
          revision_count: existing.revision_count ?? 0,
        })
      }
      updatePayload.review_history = history
      updatePayload.review_scores = null
      updatePayload.review_feedback = null
      // The previous review now lives in review_history. Clearing the stamp puts the new revision
      // back in the admin "awaiting review" queue (status 'submitted' AND reviewed_at IS NULL) and
      // lets the next review stamp it and notify the learner again.
      updatePayload.reviewed_at = null
      updatePayload.reviewed_by = null
    }

    let write = supabase
      .from('capstone_submissions')
      .update(updatePayload)
      .eq('id', existing.id)
      .eq('status', existing.status)
    if (isResubmission) {
      // A second review keeps the status and the date and only adds to the history, so the item
      // after the last one read must still be missing.
      const readCount = Array.isArray(existing.review_history) ? existing.review_history.length : 0
      write = write.is(`review_history->${readCount}`, null)
    }
    const { data: updated, error: updateError } = await write.select().maybeSingle()

    if (updateError) throw updateError
    if (!updated) throw capstoneChangedElsewhere()
    result = updated
  } else {
    const { data: inserted, error: insertError } = await supabase
      .from('capstone_submissions')
      .insert({
        user_id: userId,
        module_slug: moduleSlug,
        brief_version: briefVersion,
        content,
        status: 'submitted',
        is_public: effectiveIsPublic,
        submitted_at: now,
      })
      .select()
      .single()

    if (insertError) throw insertError
    result = inserted!
  }

  // 5. Save associated reflection if provided. A failure does not undo the submission, but the
  // learner is told: the row is submitted, so they cannot send the reflection again.
  const reflectionSaved = await saveCapstoneReflection(supabase, userId, moduleSlug, reflectionContent, reflectionIsPublic)

  // 6. Award capstone XP idempotently via xp_events ledger
  const alreadyAwarded = await hasXpEvent(supabase, userId, 'capstone', moduleSlug)
  const xpConfig = await getRuntimeXpValues(supabase)
  let xpEarned = 0

  if (!alreadyAwarded) {
    xpEarned = xpConfig.CAPSTONE_SUBMITTED
    try {
      await awardXp(supabase, userId, 'capstone', xpEarned, moduleSlug)
    } catch (xpErr) {
      console.error(`[capstones-db] Failed to award capstone XP for ${moduleSlug}:`, xpErr)
    }
  }

  // 7. Update streak
  await updateUserStreak(supabase, userId)

  // 8. Dispatch capstone.submitted notification
  try {
    const { globalNotificationDispatcher } = await import('../notifications/dispatcher')
    const { initializeNotificationConnectors } = await import('../notifications/events/connectors')
    initializeNotificationConnectors()

    const def = getCapstoneDefinition(moduleSlug)
    await globalNotificationDispatcher.dispatch({
      id: `capstone-submit-${result.id}`,
      event: 'capstone.submitted',
      userId,
      userEmail: userEmail || '',
      userName: userName || 'Learner',
      userTimezone: 'UTC',
      priority: 'medium',
      category: 'portfolio',
      occurredAt: new Date().toISOString(),
      payload: {
        submissionId: result.id,
        moduleSlug,
        moduleTitle: def?.moduleTitle || moduleSlug,
      },
    })
  } catch (notifErr) {
    console.warn('[capstones-db] Capstone submitted notification dispatch warning:', notifErr)
  }

  return {
    success: true,
    submission: result,
    xpEarned,
    message:
      (alreadyAwarded ? 'Capstone submitted (XP previously awarded).' : `Capstone submitted! ${xpEarned} XP awarded.`) +
      (reflectionSaved ? '' : REFLECTION_NOT_SAVED),
    reflectionSaved,
  }
}
