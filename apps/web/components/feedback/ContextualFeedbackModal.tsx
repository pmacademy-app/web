'use client'

import React, { useState, useEffect } from 'react'
import { MessageSquare, Star, X, Send, CheckCircle2, Award } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { apiPost } from '@/lib/api/client'

interface ContextualFeedbackModalProps {
  isOpen: boolean
  promptKey: string
  title?: string
  description?: string
  sourceEvent?: string
  onClose: () => void
}

export function ContextualFeedbackModal({
  isOpen,
  promptKey,
  title = 'Help Us Improve Prodily',
  description = 'Your thoughts help shape the future of our product management curriculum.',
  sourceEvent = 'usage_1hr',
  onClose,
}: ContextualFeedbackModalProps) {
  const [feedbackType, setFeedbackType] = useState<'private' | 'public'>('private')
  const [content, setContent] = useState('')
  const [rating, setRating] = useState(5)
  const [authorName, setAuthorName] = useState('')
  const [headline, setHeadline] = useState('')
  const [authorRole, setAuthorRole] = useState('')
  const [allowPublicFeature, setAllowPublicFeature] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleDismiss = async () => {
    try {
      await apiPost('/api/feedback', { action: 'dismiss', promptKey })
    } catch {
      // Ignored
    }
    onClose()
  }

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (feedbackType === 'public') {
        if (!authorName || !authorName.trim()) {
          setError('Please provide your name for the public review.')
          setLoading(false)
          return
        }

        if (!allowPublicFeature) {
          setError('Please check the opt-in box to submit a public homepage review.')
          setLoading(false)
          return
        }

        const res = await apiPost<{ success?: boolean; error?: string }>('/api/testimonials', {
          authorName: authorName.trim(),
          content,
          rating,
          headline,
          authorRole: authorRole || 'Prodily Learner',
          allowPublicFeature,
        })

        if (res.ok && res.data.success) {
          setSuccess(true)
          setTimeout(() => onClose(), 1800)
        } else {
          const errorMsg = res.ok
            ? res.data.error || 'Failed to submit review.'
            : res.error.message || 'Failed to submit review.'
          setError(errorMsg)
        }
      } else {
        const res = await apiPost<{ success?: boolean; error?: string }>('/api/feedback', {
          content,
          category: 'curriculum',
          sourceEvent,
          rating,
          promptKey,
          // Tells the owner which lesson or page it is about. Without the query, which can hold a token.
          pageUrl: window.location.pathname,
        })

        if (res.ok && res.data.success) {
          setSuccess(true)
          setTimeout(() => onClose(), 1800)
        } else {
          const errorMsg = res.ok
            ? res.data.error || 'Failed to submit feedback.'
            : res.error.message || 'Failed to submit feedback.'
          setError(errorMsg)
        }
      }
    } catch {
      setError('An unexpected network error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent
        showCloseButton={false}
        className="block w-full max-w-lg bg-background border border-border rounded-2xl shadow-2xl overflow-hidden p-6 space-y-5 relative"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleDismiss}
          aria-label="Dismiss feedback prompt"
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
        >
          <X className="w-4 h-4" />
        </Button>

        {success ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-success flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-foreground">Thank You!</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              {feedbackType === 'public'
                ? 'Your review has been submitted for moderation. Thank you for supporting Prodily!'
                : 'Your feedback has been saved privately for our curriculum team.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle id="feedback-modal-title" className="text-base font-bold text-foreground font-serif">
                  {title}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground leading-snug">{description}</DialogDescription>
              </div>
            </div>

            {/* Type selector: Private Feedback vs Public Review */}
            <div className="flex rounded-xl bg-secondary/60 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFeedbackType('private')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                  feedbackType === 'private'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Private Feedback
              </button>
              <button
                type="button"
                onClick={() => setFeedbackType('public')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  feedbackType === 'public'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                Public Review
              </button>
            </div>

            {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-xs font-semibold">{error}</div>}

            {/* Rating Stars */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-foreground">Your Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        star <= rating ? 'fill-amber-400 text-warning' : 'text-muted-foreground/40'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {feedbackType === 'public' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="review-name" className="text-xs font-bold text-foreground">
                    Your Full Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="review-name"
                    type="text"
                    inputSize="sm"
                    required={feedbackType === 'public'}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Alex Rivera"
                    className="rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="review-headline" className="text-xs font-bold text-foreground">
                    Headline
                  </label>
                  <Input
                    id="review-headline"
                    type="text"
                    inputSize="sm"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. Best structured PM curriculum I've taken"
                    className="rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="review-role" className="text-xs font-bold text-foreground">
                    Your Title / Role
                  </label>
                  <Input
                    id="review-role"
                    type="text"
                    inputSize="sm"
                    value={authorRole}
                    onChange={(e) => setAuthorRole(e.target.value)}
                    placeholder="e.g. Associate PM at Tech Startup"
                    className="rounded-xl"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label htmlFor="feedback-content" className="text-xs font-bold text-foreground">
                {feedbackType === 'public' ? 'Your Public Review' : 'Your Private Feedback'} <span className="text-destructive">*</span>
              </label>
              <textarea
                id="feedback-content"
                required
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  feedbackType === 'public'
                    ? 'Share your experience with Prodily...'
                    : 'What worked well? What could be improved?'
                }
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary leading-relaxed"
              />
            </div>

            {feedbackType === 'public' && (
              <label className="flex items-start gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={allowPublicFeature}
                  onChange={(e) => setAllowPublicFeature(e.target.checked)}
                  className="mt-0.5 rounded border-border text-primary focus:ring-primary cursor-pointer"
                />
                <span className="text-xs text-muted-foreground leading-snug">
                  I explicitly authorize Prodily to feature this review publicly on the homepage after review.
                </span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDismiss}
                className="rounded-xl"
              >
                Maybe Later
              </Button>
              <Button
                type="submit"
                loading={loading}
                disabled={loading}
                size="sm"
                className="rounded-xl"
              >
                {!loading && <Send className="w-3.5 h-3.5" />}
                <span>{feedbackType === 'public' ? 'Submit Review' : 'Submit Feedback'}</span>
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
