'use client'

import { useState, useEffect } from 'react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'
import { MessageSquarePlus } from 'lucide-react'
import { Model } from '@/components/marketing/site/art'
import { BOX, BOX_HEAD, BOX_WRAP, CELL, CELL_GRID, EYEBROW, SECTION_TITLE, skillAccent } from '@/components/marketing/styles'
import { ContextualFeedbackModal } from '@/components/feedback/ContextualFeedbackModal'
import { apiGet } from '@/lib/api/client'

export interface PublishedTestimonial {
  id: string
  authorName: string
  role?: string
  content: string
  createdAt?: string
}

interface ReviewsExplorerProps {
  initialReviews?: PublishedTestimonial[]
}

export function ReviewsExplorer({ initialReviews }: ReviewsExplorerProps) {
  const prefersReducedMotion = useReducedMotion()
  const [reviews, setReviews] = useState<PublishedTestimonial[]>(initialReviews || [])
  const [loading, setLoading] = useState<boolean>(initialReviews === undefined)
  const [modalOpen, setModalOpen] = useState<boolean>(false)

  // Fetch dynamic live testimonials if not provided via server props
  useEffect(() => {
    if (initialReviews !== undefined) return

    async function loadTestimonials() {
      setLoading(true)
      try {
        const res = await apiGet<{ testimonials?: PublishedTestimonial[] }>('/api/testimonials')
        if (res.ok && Array.isArray(res.data.testimonials)) {
          setReviews(res.data.testimonials)
        }
      } catch (err) {
        console.warn('Failed to load dynamic testimonials:', err)
      } finally {
        setLoading(false)
      }
    }
    void loadTestimonials()
  }, [initialReviews])

  const writeReview = (
    <button
      type="button"
      onClick={() => setModalOpen(true)}
      className="group inline-flex min-h-[3.125rem] cursor-pointer items-center justify-center gap-2 rounded-[0.875rem] bg-foreground px-5 text-[1rem] font-bold whitespace-nowrap text-background transition-[background-color,translate,scale] duration-200 ease-out hover:-translate-y-0.5 hover:bg-foreground/90 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-colors motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <MessageSquarePlus size={17} aria-hidden="true" />
      <span>Write a Review</span>
    </button>
  )

  return (
    <div className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
      {loading ? (
        <p role="status" className={cn(BOX, 'p-10 text-center text-[1rem] text-ink-muted')}>
          Loading learner reviews...
        </p>
      ) : reviews.length === 0 ? (
        /* Empty state: no published testimonials yet. */
        <div
          style={skillAccent('leadership')}
          className="grid items-center gap-8 rounded-[1.75rem] bg-tint p-6 sm:rounded-[2.5rem] sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-12 lg:p-14"
        >
          <Model name="medal" size={144} className="max-sm:!size-28" />
          <div>
            <h2 className={cn(SECTION_TITLE, 'max-w-[18ch]')}>Be one of the first learners to share your experience</h2>
            <p className="mt-4 max-w-[52ch] text-[1.125rem] leading-relaxed text-foreground/80 text-pretty">
              Your feedback helps us improve Prodily and gives future learners a clearer picture of the experience.
            </p>
          </div>
          <div>{writeReview}</div>
        </div>
      ) : (
        <div className={BOX}>
          <div className={BOX_HEAD}>
            <div>
              <p className={EYEBROW}>Learner reviews</p>
              <h2 className={cn(SECTION_TITLE, 'mt-3')}>Verified reviews ({reviews.length})</h2>
            </div>
            {writeReview}
          </div>

          <div className={cn(CELL_GRID, 'sm:grid-cols-2')}>
            {reviews.map((rev, index) => (
              // Fade and rise 16px on mount with a 40ms stagger (tw-animate-css enter
              // keyframe). The resting style is fully visible, so the cards still show if
              // CSS animation never runs. No movement under reduced motion.
              <article
                key={rev.id}
                style={prefersReducedMotion ? undefined : { animationDelay: `${index * 40}ms` }}
                className={cn(
                  CELL,
                  'flex flex-col justify-between gap-8',
                  !prefersReducedMotion &&
                    'animate-in fade-in slide-in-from-bottom-4 fill-mode-backwards motion-reduce:animate-none',
                )}
              >
                <p className="font-display text-[1.25rem] font-bold leading-snug tracking-[-0.025em] text-foreground text-pretty">
                  &ldquo;{rev.content}&rdquo;
                </p>
                <div className="flex items-end justify-between gap-4 border-t border-border pt-4">
                  <div>
                    <p className="font-bold text-foreground">{rev.authorName}</p>
                    <p className="text-[0.875rem] text-ink-muted">{rev.role || 'Verified PM Learner'}</p>
                  </div>
                  {rev.createdAt && (
                    <span className="text-[0.875rem] text-ink-muted">
                      {new Date(rev.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Contextual review feedback modal */}
      <ContextualFeedbackModal
        isOpen={modalOpen}
        promptKey="reviews_page_submission"
        title="Submit a Review for Prodily"
        description="Share your feedback on the curriculum, assignments, and mental models to help other learners."
        sourceEvent="reviews_page_manual"
        onClose={() => setModalOpen(false)}
      />
    </div>
  )
}
