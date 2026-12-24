'use client'

import React, { useState, useEffect, use } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  BookOpen,
  Send,
  AlertCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Lock,
  ExternalLink,
  Eye,
} from 'lucide-react'
import { getCapstoneDefinition, type CapstoneDefinition } from '@/config/capstones'
import {
  validateCapstoneSubmission,
  CAPSTONE_REVIEW_EXPECTATION,
  type CapstoneStatus,
} from '@/lib/capstones/capstones'
import {
  useCapstoneAutosave,
  capstoneReflectionStorageKey,
  readLocalBackup,
  writeLocalBackup,
  removeLocalBackup,
} from '@/hooks/useCapstoneAutosave'
import { RichEditor } from '@/components/capstones/RichEditor'
import { CapstoneReflection } from '@/components/capstones/CapstoneReflection'
import { SubmitConfirmationModal } from '@/components/capstones/SubmitConfirmationModal'
import { apiGet, apiPost } from '@/lib/api/client'
import {
  trackCapstoneSubmitted,
  trackPortfolioArtifactCreated,
  trackPortfolioVisitedFromCapstone,
} from '@/lib/analytics'

interface PageProps {
  params: Promise<{ module: string }>
}

interface CapstoneData {
  userId?: string
  status?: CapstoneStatus
  submission?: {
    content?: string
    revision_content?: string | null
    submitted_at?: string
    review_scores?: Record<string, number> | null
    review_feedback?: string | null
    is_public?: boolean | null
  }
  reviewAction?: 'approve' | 'reject' | 'request_changes' | null
  reflection?: { content?: string; is_public?: boolean }
  userProfile?: { username: string; isPortfolioPublic: boolean } | null
  lessonsCompleted?: number
  totalLessons?: number
  requiredLessons?: number
}

export default function CapstoneWorkspacePage({ params }: PageProps) {
  const { module: moduleSlug } = use(params)
  const capstoneDef = getCapstoneDefinition(moduleSlug)

  if (!capstoneDef) {
    return (
      <div className="container mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
        <h1 className="text-xl font-bold font-serif">Module Capstone Not Found</h1>
        <p className="text-xs text-muted-foreground">Invalid module slug specified.</p>
        <Link href="/capstones" className="inline-flex items-center gap-2 text-xs font-bold text-primary">
          <ArrowLeft className="w-4 h-4" /> Return to Capstones Overview
        </Link>
      </div>
    )
  }

  return <CapstoneLoader key={moduleSlug} moduleSlug={moduleSlug} capstoneDef={capstoneDef} />
}

interface WorkspaceProps {
  moduleSlug: string
  capstoneDef: CapstoneDefinition
}

/** No editor until the server copy is known: an empty one could be autosaved over a real draft. */
function CapstoneLoader({ moduleSlug, capstoneDef }: WorkspaceProps) {
  const [data, setData] = useState<CapstoneData | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function loadData() {
      try {
        const res = await apiGet<CapstoneData>(`/api/capstones/${moduleSlug}`)
        if (cancelled) return
        if (res.ok) setData(res.data)
        else setFailed(true)
      } catch (err) {
        console.error('Error loading capstone data:', err)
        if (!cancelled) setFailed(true)
      }
    }
    loadData()
    return () => {
      cancelled = true
    }
  }, [moduleSlug, attempt])

  if (data) {
    return <CapstoneWorkspace moduleSlug={moduleSlug} capstoneDef={capstoneDef} data={data} />
  }

  return (
    <div className="container mx-auto px-4 py-16 text-center space-y-4">
      {failed ? (
        <div role="alert" className="space-y-4">
          <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
          <p className="text-sm text-foreground">
            We could not load your capstone. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false)
              setAttempt((n) => n + 1)
            }}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Loading your capstone...
        </p>
      )}
    </div>
  )
}

function CapstoneWorkspace({ moduleSlug, capstoneDef, data }: WorkspaceProps & { data: CapstoneData }) {
  const submission = data.submission
  const userId = data.userId || null
  const userProfile = data.userProfile ?? null
  const isApproved = data.reviewAction === 'approve'
  // The server only takes a revision after these two.
  const canRevise = data.reviewAction === 'request_changes' || data.reviewAction === 'reject'

  // Local component states
  const [submissionStatus, setSubmissionStatus] = useState<CapstoneStatus>(
    data.status || (submission ? 'unlocked' : 'locked')
  )
  const [submittedAt, setSubmittedAt] = useState<string | null>(submission?.submitted_at || null)
  const [serverContent, setServerContent] = useState<string>(
    submission ? submission.content || '' : capstoneDef.starterTemplate
  )
  const [revisionContent, setRevisionContent] = useState<string | null>(submission?.revision_content ?? null)

  // The reflection has no server draft, so an unsubmitted one lives in this browser.
  const reflectionKey = userId ? capstoneReflectionStorageKey(userId, moduleSlug) : null
  const serverReflection = data.reflection?.content || ''
  const [reflection, setReflection] = useState(() => {
    const canStillSubmit = data.status !== 'submitted' && !isApproved
    const backup = reflectionKey && canStillSubmit ? readLocalBackup(reflectionKey) : null
    return backup?.known?.includes(serverReflection)
      ? { content: backup.text, isPublic: backup.isPublic === true }
      : { content: serverReflection, isPublic: Boolean(data.reflection?.is_public) }
  })
  const reflectionContent = reflection.content
  const reflectionIsPublic = reflection.isPublic
  const updateReflection = (next: typeof reflection) => {
    setReflection(next)
    if (reflectionKey) {
      writeLocalBackup(reflectionKey, {
        text: next.content,
        isPublic: next.isPublic,
        known: [serverReflection],
      })
    }
  }
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [reviewScores, setReviewScores] = useState<Record<string, number> | null>(
    submission?.review_scores || null
  )
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(submission?.review_feedback || null)
  const [isPublicSubmission, setIsPublicSubmission] = useState<boolean>(submission?.is_public === true)
  const [isEditingResubmission, setIsEditingResubmission] = useState<boolean>(false)
  // XP the server actually awarded for this submission (from the submit response). Null when
  // the page was loaded after an earlier submission, so no figure is invented.
  const [awardedXp, setAwardedXp] = useState<number | null>(null)
  const [isInstructionsCollapsed, setIsInstructionsCollapsed] = useState<boolean>(false)

  // Phase 7 (7.1): progress toward eligibility, for the locked-state preview.
  const progress = {
    lessonsCompleted: Number(data.lessonsCompleted ?? 0),
    totalLessons: Number(data.totalLessons ?? 10),
    requiredLessons: Number(data.requiredLessons ?? 8),
  }

  const isLocked =
    (submissionStatus === 'submitted' || submissionStatus === 'reviewed') && !isEditingResubmission

  // Debounced Autosave Hook
  const {
    content,
    setContent,
    status: autosaveStatus,
    error: autosaveError,
    saveNow,
    clearLocalDraft,
  } = useCapstoneAutosave({
    moduleSlug,
    userId,
    initialContent: isEditingResubmission ? (revisionContent ?? serverContent) : serverContent,
    isLocked,
    revision: submissionStatus === 'reviewed',
  })

  // Calculate live validation for requirements
  const validation = validateCapstoneSubmission(moduleSlug, content)

  // Handle Submission Confirm (Phase 4 Direct-to-Portfolio)
  const handleConfirmSubmit = async (isPublic: boolean) => {
    try {
      setIsSubmitting(true)
      await saveNow()

      const res = await apiPost<{
        submission?: { submitted_at?: string; is_public?: boolean | null }
        xpEarned?: number
        message?: string
        reflectionSaved?: boolean
        error?: string
      }>(`/api/capstones/${moduleSlug}/submit`, {
        content,
        reflectionContent,
        reflectionIsPublic,
        isPublic,
      })

      if (!res.ok) {
        throw new Error(res.error.message || 'Submission failed.')
      }

      const result = res.data

      // The draft is now a submission; drop the local backup so it cannot resurface.
      clearLocalDraft()
      if (reflectionKey && result.reflectionSaved !== false) removeLocalBackup(reflectionKey)
      setServerContent(content)
      setRevisionContent(null)
      setSubmissionStatus('submitted')
      setSubmittedAt(result.submission?.submitted_at || new Date().toISOString())
      setIsPublicSubmission(result.submission?.is_public === true)
      // The last review was about the version before this one.
      setReviewScores(null)
      setReviewFeedback(null)
      const xpEarned =
        typeof result.xpEarned === 'number' && Number.isFinite(result.xpEarned) && result.xpEarned > 0
          ? result.xpEarned
          : null
      setAwardedXp(xpEarned)
      setSubmitSuccessMsg(
        result.message ||
          (xpEarned !== null
            ? `Capstone submitted successfully! ${xpEarned} XP awarded.`
            : 'Capstone submitted successfully!')
      )
      setIsSubmitModalOpen(false)

      // Track Phase 4 analytics events safely (non-blocking, zero-PII)
      try {
        trackCapstoneSubmitted(moduleSlug, capstoneDef?.moduleTitle)
        trackPortfolioArtifactCreated(moduleSlug, isPublic)
      } catch (analyticsErr) {
        console.warn('Analytics tracking error:', analyticsErr)
      }
      setIsEditingResubmission(false)
      setSubmitError(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit capstone.'
      setSubmitError(msg)
      // Close the dialog so the reason is visible.
      setIsSubmitModalOpen(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submissionStatus === 'locked') {
    // Phase 7 (7.1): a locked capstone is a *visible destination*, not a blank wall. Show the real
    // deliverable, scenario, requirements and progress toward eligibility so the learner knows what
    // they are working toward — while the editor and submission stay gated (server-enforced).
    const remaining = Math.max(0, progress.requiredLessons - progress.lessonsCompleted)
    const pct = Math.min(
      100,
      Math.round((progress.lessonsCompleted / Math.max(1, progress.requiredLessons)) * 100)
    )
    return (
      <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/capstones"
            className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
            aria-label="Back to capstones"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              Module {String(capstoneDef.moduleNumber).padStart(2, '0')} Capstone
            </span>
            <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
              <Clock className="w-3 h-3" /> {capstoneDef.estimatedHours}
            </span>
          </div>
        </div>

        {/* What you'll build */}
        <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-secondary/50 text-[11px] font-medium text-foreground">
            <Award className="w-3.5 h-3.5 text-primary" />
            <span>Deliverable: {capstoneDef.deliverableType}</span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-foreground leading-snug">
            {capstoneDef.title}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">{capstoneDef.tagline}</p>
          <div className="pt-1 space-y-1.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-primary">Your scenario</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{capstoneDef.scenario}</p>
          </div>
        </div>

        {/* Progress toward eligibility */}
        <div
          className="rounded-2xl border border-border bg-card/70 p-6 space-y-3"
          aria-label={`Capstone progress: ${progress.lessonsCompleted} of ${progress.requiredLessons} required lessons completed`}
        >
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-foreground flex items-center gap-2">
              <Lock className="w-4 h-4 text-muted-foreground" aria-hidden="true" /> Unlocks after{' '}
              {progress.requiredLessons} lessons in {capstoneDef.moduleTitle}
            </span>
            <span className="text-muted-foreground font-mono text-xs">
              {progress.lessonsCompleted}/{progress.requiredLessons}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {remaining > 0 ? (
              <>
                <strong className="text-foreground">{remaining} more lesson{remaining === 1 ? '' : 's'}</strong>{' '}
                in this module and the workspace opens. Then you can submit it for capstone XP and a
                portfolio artifact.
              </>
            ) : (
              <>You&apos;re eligible. Reopen this page to start your deliverable.</>
            )}
          </p>
        </div>

        {/* What you'll be assessed on (visible, not gated) */}
        <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-xs">
          <h2 className="text-sm font-bold font-serif text-foreground flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-primary" /> What your deliverable will include
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {capstoneDef.requirements.map((req) => (
              <div key={req.id} className="p-2.5 rounded-lg border border-border/60 bg-background/60 space-y-0.5">
                <span className="font-bold text-foreground text-xs block">{req.label}</span>
                <span className="text-muted-foreground/80 text-[11px] leading-tight block">{req.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <Link
            href="/capstones"
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-border bg-card text-foreground hover:bg-secondary transition-colors"
          >
            All Capstones
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2 text-xs font-bold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Continue Learning
          </Link>
        </div>
      </div>
    )
  }

  const formattedSubmittedDate = submittedAt ? new Date(submittedAt).toLocaleDateString() : ''

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Top Navigation & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/capstones"
            className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
            aria-label="Back to capstones"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                Module {String(capstoneDef.moduleNumber).padStart(2, '0')} Capstone
              </span>
              <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                <Clock className="w-3 h-3" /> {capstoneDef.estimatedHours}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold font-serif text-foreground mt-0.5">
              {capstoneDef.title}
            </h1>
          </div>
        </div>

        {/* Right Status & Submit CTA */}
        <div className="flex items-center gap-3">
          {/* Autosave Status Indicator */}
          {!isLocked && (
            <div className="text-[11px] font-mono text-muted-foreground flex items-center gap-1.5">
              {autosaveStatus === 'saving' && (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  <span className="text-warning font-semibold">Saving...</span>
                </>
              )}
              {autosaveStatus === 'saved' && (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-success font-semibold">Draft Saved</span>
                </>
              )}
              {autosaveStatus === 'error' && (
                <>
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-danger font-semibold">Saved Locally</span>
                </>
              )}
              {autosaveStatus === 'conflict' && (
                <>
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-danger font-semibold">Not Saved</span>
                </>
              )}
            </div>
          )}

          {isLocked ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-success text-xs font-bold border border-emerald-500/20">
              <CheckCircle2 className="w-4 h-4" />
              <span>Submitted{formattedSubmittedDate ? ` on ${formattedSubmittedDate}` : ''}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsSubmitModalOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm transition-all flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Submit Deliverable</span>
            </button>
          )}
        </div>
      </div>

      {/* Submit Error Banner (replaces alert), also shown when the server refuses a save */}
      {(submitError || (!isLocked && autosaveStatus === 'conflict')) && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-medium text-destructive flex items-center justify-between gap-3"
        >
          <span>{submitError || autosaveError}</span>
          <div className="flex items-center gap-3 shrink-0">
            {autosaveStatus === 'conflict' && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="text-xs underline hover:no-underline cursor-pointer"
              >
                Reload
              </button>
            )}
            {submitError && (
              <button
                type="button"
                onClick={() => setSubmitError(null)}
                className="text-xs underline hover:no-underline cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Reviewer Feedback & Rubric Scores (AG-27) */}
      {(reviewScores || reviewFeedback) && (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-bold font-serif text-foreground flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-primary" /> Review & Rubric Evaluation
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {!isApproved
                  ? 'Review feedback and detailed rubric scores from the reviewer.'
                  : isPublicSubmission
                    ? 'Your capstone was approved and is published on your public portfolio.'
                    : 'Your capstone was approved. It is private, so only you can see it.'}
              </p>
            </div>
            {canRevise && !isEditingResubmission && (
              <button
                type="button"
                onClick={() => setIsEditingResubmission(true)}
                className="px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer self-start sm:self-auto"
              >
                Edit and resubmit
              </button>
            )}
          </div>

          {reviewFeedback && (
            <div className="p-4 rounded-xl bg-secondary/60 border border-border space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Reviewer Feedback</p>
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{reviewFeedback}</p>
            </div>
          )}

          {reviewScores && capstoneDef && capstoneDef.requirements.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Rubric Scores</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {capstoneDef.requirements.map((req) => {
                  const score = reviewScores[req.id]
                  const scoreLabel =
                    score === 3
                      ? 'Exemplary (3/3)'
                      : score === 2
                      ? 'Proficient (2/3)'
                      : score === 1
                      ? 'Developing (1/3)'
                      : score === 0
                      ? 'Missing (0/3)'
                      : 'Not scored'
                  return (
                    <div key={req.id} className="p-3 rounded-lg border border-border bg-background space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-foreground text-xs">{req.label}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                          {scoreLabel}
                        </span>
                      </div>
                      <p className="text-muted-foreground text-[11px] leading-tight">{req.description}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Post-Submission Portfolio Showcase Card (Phase 4 Direct-to-Portfolio) */}
      {isLocked && (
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-card to-background p-6 md:p-7 shadow-xs space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="p-3 rounded-xl bg-emerald-500/15 text-success shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base md:text-lg font-bold font-serif text-foreground">
                    {isPublicSubmission && userProfile?.isPortfolioPublic !== false
                      ? 'Your capstone is now part of your portfolio!'
                      : 'Your capstone is saved'}
                  </h2>
                  {awardedXp !== null && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-success border border-emerald-500/30">
                      +{awardedXp} XP Awarded
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {userProfile?.isPortfolioPublic === false ? (
                    <>
                      Saved securely to your personal portfolio. Your profile is currently set to Private in Settings.
                    </>
                  ) : !isPublicSubmission ? (
                    <>Saved to your learning record. It is not shown on your public portfolio.</>
                  ) : (
                    <>
                      Live and showcased on your public portfolio at{' '}
                      <span className="font-mono text-foreground font-semibold">
                        /p/{userProfile?.username || 'you'}#capstones
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:pt-0">
              {userProfile?.username && (
                <Link
                  href={`/p/${userProfile.username}#capstones`}
                  onClick={() => trackPortfolioVisitedFromCapstone(moduleSlug)}
                  className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition-all shadow-xs flex items-center gap-2"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Portfolio</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </Link>
              )}
              <Link
                href="/dashboard"
                className="px-4 py-2.5 rounded-xl border border-border bg-card text-foreground font-semibold text-xs hover:bg-secondary transition-colors flex items-center gap-1.5"
              >
                <span>Continue Learning</span>
                <ArrowRight className="w-3 h-3 text-muted-foreground" />
              </Link>
            </div>
          </div>

          {/* Honest review expectation (Phase 7, 7.3) */}
          <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-background/60 p-3.5">
            <Clock className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-semibold text-foreground">{CAPSTONE_REVIEW_EXPECTATION.heading}:</span>{' '}
              {CAPSTONE_REVIEW_EXPECTATION.reviewNote}
            </p>
          </div>
        </div>
      )}

      {/* Success Notification Alert Banner (Temporary feedback if freshly submitted) */}
      {submitSuccessMsg && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center justify-between text-xs text-success animate-in fade-in duration-300">
          <div className="flex items-center gap-2.5 font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{submitSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitSuccessMsg(null)}
            className="text-xs underline hover:no-underline font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Prompt & Instructions Panel */}
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setIsInstructionsCollapsed(!isInstructionsCollapsed)}
          className="w-full px-6 py-4 flex items-center justify-between bg-card hover:bg-secondary/30 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-serif text-foreground">
                Capstone Scenario & Submission Guidelines
              </h2>
              <p className="text-xs text-muted-foreground">{capstoneDef.tagline}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span>{isInstructionsCollapsed ? 'Expand Guidelines' : 'Collapse Guidelines'}</span>
            {isInstructionsCollapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </div>
        </button>

        {!isInstructionsCollapsed && (
          <div className="px-6 pb-6 border-t border-border/60 pt-4 space-y-5 text-xs text-foreground">
            {/* Scenario Description */}
            <div className="space-y-1.5">
              <h3 className="font-bold uppercase tracking-wider text-[11px] text-primary">
                Product Scenario Context
              </h3>
              <p className="text-muted-foreground leading-relaxed text-xs md:text-sm">
                {capstoneDef.scenario}
              </p>
            </div>

            {/* Grid: Instructions & Requirements */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Instructions */}
              <div className="space-y-2">
                <h3 className="font-bold text-foreground text-xs flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-primary" /> Core Instructions
                </h3>
                <ul className="list-disc list-inside space-y-1.5 text-muted-foreground leading-relaxed">
                  {capstoneDef.instructions.map((inst, i) => (
                    <li key={i}>{inst}</li>
                  ))}
                </ul>
              </div>

              {/* Requirements Checklist */}
              <div className="space-y-2">
                <h3 className="font-bold text-foreground text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Submission Checklist
                </h3>
                <div className="space-y-2">
                  {capstoneDef.requirements.map((req) => (
                    <div
                      key={req.id}
                      className="p-2.5 rounded-lg border border-border/60 bg-background/60 space-y-0.5"
                    >
                      <span className="font-bold text-foreground block">{req.label}</span>
                      <span className="text-muted-foreground/80 text-[11px] leading-tight block">
                        {req.description}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Deliverable Readiness Progress Indicator */}
      {!isLocked && (
        <div className="rounded-xl border border-border bg-card/70 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-foreground flex items-center gap-1.5">
              <Award className="w-4 h-4 text-primary" /> Deliverable Readiness
            </span>
            <span className={validation.isValid ? 'text-success font-bold' : 'text-muted-foreground'}>
              {validation.wordCount} / {capstoneDef.minWordCount} words{' '}
              {validation.isValid
                ? '(Ready to Submit ✓)'
                : validation.wordCount < capstoneDef.minWordCount
                  ? `(${capstoneDef.minWordCount - validation.wordCount} words remaining)`
                  : `(${validation.missingRequirements[0]})`}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${validation.isValid ? 'bg-emerald-500' : 'bg-primary'}`}
              style={{ width: `${Math.min(100, Math.round((validation.wordCount / capstoneDef.minWordCount) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Rich Text Editor */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <label htmlFor="capstone-rich-editor" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Deliverable Workspace (Notion-Style Editor)
          </label>
          <span className="text-[11px] text-muted-foreground font-mono">
            {validation.wordCount} words (Min {capstoneDef.minWordCount})
          </span>
        </div>

        <RichEditor
          // It opens in preview when mounted locked; remount so unlocking gives the writing view.
          key={String(isLocked)}
          value={content}
          onChange={setContent}
          isLocked={isLocked}
          minWordCount={capstoneDef.minWordCount}
        />
      </div>

      {/* Reflection Component Integration */}
      <CapstoneReflection
        content={reflectionContent}
        isPublic={reflectionIsPublic}
        onChangeContent={(value) => updateReflection({ ...reflection, content: value })}
        onChangeIsPublic={(value) => updateReflection({ ...reflection, isPublic: value })}
        isLocked={isLocked}
      />

      {/* Submit Confirmation Modal (Phase 4 Direct-to-Portfolio Surface) */}
      <SubmitConfirmationModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        validation={validation}
        isSubmitting={isSubmitting}
        moduleTitle={capstoneDef.moduleTitle}
        userProfile={userProfile}
      />
    </div>
  )
}
