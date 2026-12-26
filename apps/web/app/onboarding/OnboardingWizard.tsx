'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { submitOnboarding, recordOnboardingStep, OnboardingData } from './actions'
import {
  ONBOARDING_PRIMARY_DESTINATION,
  ONBOARDING_SECONDARY_DESTINATION,
  onboardingPrimaryLabel,
  type OnboardingDestination,
} from './onboarding-destinations'
import { Button } from '@/components/ui/button'
import { BrandMarkProdily } from '@/components/brand/BrandLogo'
import { CURRICULUM_MODULE_META, CurriculumModuleMeta } from '@/lib/curriculum/curriculum-meta'
import { AuthErrorNotice } from '@/components/auth/AuthErrorNotice'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, FIELD, SHEET } from '@/components/marketing/styles'
import { trackSignUp } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { HEARD_FROM_OPTIONS } from '@/lib/attribution/signup-attribution'
import { DEFAULT_GOAL_OPTIONS, DEFAULT_EXPERIENCE_OPTIONS } from '@/lib/onboarding/onboarding-defaults'
import type { OnboardingSettings, OnboardingFieldOption } from '@/lib/settings/types'

interface OnboardingUser {
  id: string
  user_metadata?: {
    full_name?: string
    avatar_url?: string
    username?: string
  }
}

interface OnboardingProfile {
  goal?: string | null
  career_role?: string | null
}

interface OnboardingWizardProps {
  user: OnboardingUser
  profile: OnboardingProfile | null
  onboardingSettings?: OnboardingSettings
  /**
   * Sanitized same-origin path the learner was headed to before onboarding (for
   * example the lesson they signed up from). When set, "Start Learning" goes there
   * instead of the recommended lesson. A locked lesson is handled by the lesson's own
   * gate, so no unlock check is needed here.
   */
  nextPath?: string | null
  /** True when the learner has already finished at least one lesson. */
  hasCompletedLesson?: boolean
  /** True until the learner has answered "How did you hear about Prodily?". */
  askHeardFrom?: boolean
}

// Phase 4 (Collapse the Entrance): the draft key is bumped from _v2 so a learner who had a
// partially-filled 4-step draft in progress is not fed stale identity fields into the new
// single-screen flow. Only goal + experience are persisted here.
const DRAFT_STORAGE_KEY = 'prodily_onboarding_path_v1'

const QUESTION =
  'mb-3.5 font-display text-[1.3125rem] font-bold leading-snug tracking-[-0.02em] text-foreground'
const OPTION =
  'w-full cursor-pointer rounded-2xl border border-border-strong bg-surface px-5 text-left text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'
const OPTION_ON = 'border-primary bg-primary-soft ring-1 ring-primary'

/**
 * Maps the learner's goal + experience to a recommended starting module. Used only to render a
 * non-blocking hint on this screen; the recommendation is not required to complete onboarding.
 */
function computeRecommendation(
  goalId?: string,
  experienceId?: string,
  goalOptions?: OnboardingFieldOption[]
): CurriculumModuleMeta {
  const selectedGoal = goalOptions?.find((g) => g.id === goalId)
  if (selectedGoal?.recommendedModule && CURRICULUM_MODULE_META[selectedGoal.recommendedModule]) {
    if (experienceId === 'beginner' || experienceId === 'learning') {
      return CURRICULUM_MODULE_META.foundations || CURRICULUM_MODULE_META[selectedGoal.recommendedModule]
    }
    return CURRICULUM_MODULE_META[selectedGoal.recommendedModule]
  }
  return CURRICULUM_MODULE_META.foundations || Object.values(CURRICULUM_MODULE_META)[0]
}

interface PathDraft {
  goal: string
  career_role: string
}

/**
 * Phase 4 — one-screen onboarding.
 *
 * The critical path collects only what makes the learning path meaningful: a primary goal and an
 * experience level. Everything the old 4-step wizard demanded up front — username, display name,
 * avatar, bio and social/portfolio URLs — is DEFERRED. A public portfolio identity is only useful
 * once the learner has something to show, so it is collected later in Settings → Portfolio (which
 * validates the same fields identically). This shortens the distance between "I signed up" and
 * "I can start learning" to a single focused screen.
 */
// Note: `user` is accepted for a stable prop contract (and future use) but the collapsed
// single-screen flow needs no per-user client state, so it is intentionally not destructured.
export default function OnboardingWizard({ profile, onboardingSettings, nextPath = null, hasCompletedLesson = false, askHeardFrom = false }: OnboardingWizardProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Resolve admin-configured options or fall back to the rich defaults.
  const activeGoalList = onboardingSettings?.fieldOptions?.goal?.filter((o) => o.enabled !== false)
  const goalOptions: OnboardingFieldOption[] =
    activeGoalList && activeGoalList.length > 0 ? activeGoalList : DEFAULT_GOAL_OPTIONS

  const activeExpList = onboardingSettings?.fieldOptions?.experience_level?.filter((o) => o.enabled !== false)
  const experienceOptions: OnboardingFieldOption[] =
    activeExpList && activeExpList.length > 0 ? activeExpList : DEFAULT_EXPERIENCE_OPTIONS

  const [goal, setGoal] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(DRAFT_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<PathDraft>
          if (parsed.goal) return parsed.goal
        }
      } catch {
        // Storage unavailable
      }
    }
    return profile?.goal || ''
  })

  const [careerRole, setCareerRole] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(DRAFT_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<PathDraft>
          if (parsed.career_role) return parsed.career_role
        }
      } catch {
        // Storage unavailable
      }
    }
    return profile?.career_role || ''
  })

  const [heardFrom, setHeardFrom] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Phase 2 — record that the learner reached the onboarding screen for the per-step funnel.
  // The flow is now a single step; recording step 1 keeps the marker accurate. Best-effort and
  // fire-and-forget: the action is monotonic and swallows its own errors, so it never blocks the
  // wizard.
  useEffect(() => {
    void recordOnboardingStep(1)
  }, [])

  const persistDraft = (next: PathDraft) => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage unavailable
    }
  }

  const selectGoal = (id: string) => {
    setErrorMsg(null)
    setGoal(id)
    persistDraft({ goal: id, career_role: careerRole })
  }

  const selectExperience = (id: string) => {
    setErrorMsg(null)
    setCareerRole(id)
    persistDraft({ goal, career_role: id })
  }

  const handleComplete = (targetDestination: OnboardingDestination) => {
    setErrorMsg(null)

    if (!goal) {
      setErrorMsg('Please choose your primary learning goal.')
      return
    }
    if (!careerRole) {
      setErrorMsg('Please choose your experience level.')
      return
    }

    // Only the two required fields are sent. Deferred identity fields are omitted so the server
    // leaves them untouched (NULL for a new learner, collected later in Settings → Portfolio).
    const payload: OnboardingData = { goal, career_role: careerRole, heard_from: heardFrom || undefined }

    startTransition(async () => {
      const result = await submitOnboarding(payload)

      if (result.error) {
        setErrorMsg(result.error)
        return
      }

      trackSignUp()

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY)
      } catch {
        // Storage unavailable
      }

      // Phase 6: "Start Learning" (primary CTA) lands on the recommended module's entry lesson
      // resolved server-side — meaningful under the module-entry unlock treatment, and safely
      // falling back to the first actionable lesson otherwise. "Explore Curriculum" (secondary)
      // still opens the full /academy list.
      const recommendedLessonPath =
        'recommendedLessonPath' in result ? result.recommendedLessonPath : null
      // A `next` carried from signup (the lesson the learner came for) wins over the
      // recommendation on the primary CTA.
      const primaryTarget = nextPath ?? recommendedLessonPath
      const destination =
        targetDestination === ONBOARDING_PRIMARY_DESTINATION && primaryTarget
          ? primaryTarget
          : targetDestination

      router.push(destination)
      router.refresh()
    })
  }

  const recommendedModule =
    goal && careerRole ? computeRecommendation(goal, careerRole, goalOptions) : null

  return (
    <main className="mx-auto grid min-h-[100dvh] max-w-[107.5rem] bg-background md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-8 lg:gap-[4.5rem]">
      <div className="min-w-0 px-5 pt-3 md:pl-10 md:pr-0 md:pt-5 lg:pl-20">
        {/* Brand Header */}
        <div className="flex min-h-11 items-center">
          <BrandMarkProdily size="sm" priority />
        </div>

        <div className="pt-7 md:pb-10 md:pt-12">
          <h1 className="font-display text-[clamp(2.25rem,3.5vw,3.125rem)] font-bold leading-[1.06] tracking-[-0.035em] text-foreground text-balance">
            Set up your path
          </h1>
          <p className="mt-2.5 text-[1.0625rem] leading-relaxed text-ink-muted text-pretty md:text-[1.1875rem]">
            Two quick choices and you are learning. You can add your profile and portfolio details
            anytime in Settings.
          </p>

          {/* Error Alert */}
          {errorMsg && (
            <AuthErrorNotice error={{ message: errorMsg }} className="mt-6" />
          )}

          {/* Goal */}
          <fieldset className="mt-9 min-w-0">
            <legend className={QUESTION}>What is your main goal?</legend>
            <div className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label="Primary learning goal" aria-required="true">
              {goalOptions.map((opt) => {
                const isSelected = goal === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => selectGoal(opt.id)}
                    disabled={isPending}
                    className={cn(OPTION, 'grid grid-cols-[1.375rem_minmax(0,1fr)] items-center gap-4 py-3.5', isSelected && OPTION_ON)}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-[1.375rem] rounded-full', isSelected ? 'border-[0.4375rem] border-primary' : 'border-2 border-border-strong')}
                    />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{opt.label}</span>
                      {opt.description && <span className="block text-[0.90625rem] leading-snug text-ink-muted">{opt.description}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* Experience */}
          <fieldset className="mt-9 min-w-0">
            <legend className={QUESTION}>How much product experience do you have?</legend>
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2" role="radiogroup" aria-label="Experience level" aria-required="true">
              {experienceOptions.map((opt) => {
                const isSelected = careerRole === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => selectExperience(opt.id)}
                    disabled={isPending}
                    className={cn(OPTION, 'min-h-[3.375rem] py-2.5', isSelected && OPTION_ON)}
                  >
                    <span className="block font-medium leading-snug">{opt.label}</span>
                    {opt.description && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-muted">{opt.description}</span>}
                  </button>
                )
              })}
            </div>
          </fieldset>

          {askHeardFrom && (
            <div className="mt-9">
              <label htmlFor="onboarding-heard-from" className={cn(QUESTION, 'block')}>
                How did you hear about Prodily?{' '}
                <span className="font-sans text-[1rem] font-normal tracking-normal text-ink-muted">(optional)</span>
              </label>
              <select
                id="onboarding-heard-from"
                name="heard_from"
                value={heardFrom}
                onChange={(e) => setHeardFrom(e.target.value)}
                disabled={isPending}
                className={cn(FIELD, 'select-chevron cursor-pointer pr-11 disabled:cursor-not-allowed disabled:opacity-60')}
              >
                <option value="">Choose one</option>
                {HEARD_FROM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 p-2 pt-6 md:p-4 md:pl-0">
        <div className="bg-sky-tall flex w-full items-end rounded-[1.375rem] px-4 pb-4 pt-[5.625rem] md:rounded-[1.625rem] md:p-6 lg:p-10">
          <div className={cn(SHEET, 'w-full p-6 md:sticky lg:p-8 md:bottom-6')}>
            {/* Arrived from a lesson (?next=): finishing returns there, so say that instead of
                recommending a module the learner will not land on (W8). */}
            {nextPath ? (
              <p data-testid="onboarding-continue-hint" className="mb-6 font-semibold text-foreground">
                You&apos;ll continue with the lesson you were reading.
              </p>
            ) : null}

            {/* Non-blocking recommendation hint */}
            {!nextPath && recommendedModule && (
              <div className="mb-6 animate-in fade-in duration-200 motion-reduce:animate-none" aria-live="polite">
                <p className="text-[0.875rem] text-ink-muted">Recommended start</p>
                <p className="mt-1.5 mb-3 font-display text-[1.875rem] font-bold leading-[1.14] tracking-[-0.03em] text-foreground text-balance">
                  {recommendedModule.name}
                </p>
                <p className="text-[0.875rem] leading-relaxed text-ink-muted">{recommendedModule.description}</p>
              </div>
            )}

            {/* Completion CTAs: one obvious primary action, plus a low-emphasis explore option. */}
            <div className="flex flex-col gap-2.5">
              <Button
                type="button"
                onClick={() => handleComplete(ONBOARDING_PRIMARY_DESTINATION)}
                disabled={isPending}
                className={cn(BUTTON_PRIMARY, 'w-full px-4 leading-snug whitespace-normal')}
              >
                {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {isPending ? 'Launching…' : onboardingPrimaryLabel(hasCompletedLesson, nextPath)}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleComplete(ONBOARDING_SECONDARY_DESTINATION)}
                disabled={isPending}
                className={cn(BUTTON_SECONDARY, 'w-full')}
              >
                Explore curriculum
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
