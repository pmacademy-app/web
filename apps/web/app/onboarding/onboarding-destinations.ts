/**
 * Post-onboarding destinations (Phase 3, 3.1).
 *
 * The dominant "Start Learning" CTA lands on /dashboard, which renders the
 * next-lesson panel ("Start your first lesson"), the lowest-friction path to a
 * meaningful first learning action. Browsing the full curriculum at /academy (nine
 * collapsed modules) is the secondary, exploratory choice.
 *
 * Kept in a standalone module so the routing decision is unit-testable without importing
 * the full client wizard component.
 */

export const ONBOARDING_PRIMARY_DESTINATION = '/dashboard' as const
export const ONBOARDING_SECONDARY_DESTINATION = '/academy' as const

export type OnboardingDestination =
  | typeof ONBOARDING_PRIMARY_DESTINATION
  | typeof ONBOARDING_SECONDARY_DESTINATION

/** Label of the onboarding primary button for a learner with no finished lesson. */
export const ONBOARDING_FIRST_LESSON_LABEL = 'Start your first lesson'
/** Label of the onboarding primary button for everyone else. */
export const ONBOARDING_DEFAULT_PRIMARY_LABEL = 'Start Learning'

/**
 * Primary button label. A learner with zero completed lessons and no `next` target is sent
 * straight to a lesson, so the button says so. With a `next` target the learner is returning
 * to a specific lesson, so the generic label stays.
 */
export function onboardingPrimaryLabel(hasCompletedLesson: boolean, nextPath: string | null): string {
  return !hasCompletedLesson && !nextPath
    ? ONBOARDING_FIRST_LESSON_LABEL
    : ONBOARDING_DEFAULT_PRIMARY_LABEL
}
