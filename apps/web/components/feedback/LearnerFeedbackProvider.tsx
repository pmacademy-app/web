'use client'

import React, { useState, useEffect } from 'react'
import { useUsageTimeTracker } from '@/hooks/useUsageTimeTracker'
import { ContextualFeedbackModalLazy, useOpenedOnce } from '@/components/layout/lazy-modals'

/**
 * Contextual feedback prompts are triggered by four sources:
 *  1. 1-hour usage milestone (via useUsageTimeTracker)
 *  2. Module completion (via 'learner:feedback:prompt' CustomEvent with key='module_complete')
 *  3. Capstone completion (via 'learner:feedback:prompt' CustomEvent with key='capstone_complete')
 *  4. The review link in the certificate email (/dashboard?review=1)
 *
 * Completion pages dispatch: new CustomEvent('learner:feedback:prompt', { detail: { key: 'module_complete' } })
 */
export function LearnerFeedbackProvider() {
  const [modalOpen, setModalOpen] = useState(false)
  const [promptKey, setPromptKey] = useState('usage_1hr')
  const [title, setTitle] = useState('Help Us Improve Prodily')

  const triggerPrompt = (key: string) => {
    if (key === 'module_complete') {
      setTitle('Congratulations on Completing the Module!')
    } else if (key === 'capstone_complete') {
      setTitle('Amazing Job Completing Your Capstone!')
    } else if (key === 'header_feedback' || key === 'manual') {
      setTitle('Share Your Feedback & Review')
    } else {
      setTitle('Enjoying Prodily?')
    }
    setPromptKey(key)
    setModalOpen(true)
  }

  // Trigger 1: 1-hour active usage via polling hook
  useUsageTimeTracker({
    onPromptTriggered: (key) => triggerPrompt(key),
  })

  // Trigger 2 & 3: Module/capstone completion via CustomEvent bridge
  // Completion pages dispatch: new CustomEvent('learner:feedback:prompt', { detail: { key } })
  useEffect(() => {
    const handlePromptEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string }>).detail
      if (detail?.key) {
        triggerPrompt(detail.key)
      }
    }
    window.addEventListener('learner:feedback:prompt', handlePromptEvent)
    // Trigger 4: the review link in the certificate email.
    if (new URLSearchParams(window.location.search).get('review') === '1') {
      window.dispatchEvent(new CustomEvent('learner:feedback:prompt', { detail: { key: 'manual' } }))
    }
    return () => window.removeEventListener('learner:feedback:prompt', handlePromptEvent)
  }, [])

  // The listeners above stay eager; the modal's code downloads on its first prompt.
  const modalMounted = useOpenedOnce(modalOpen)
  if (!modalMounted) return null

  return (
    <ContextualFeedbackModalLazy
      isOpen={modalOpen}
      promptKey={promptKey}
      title={title}
      onClose={() => setModalOpen(false)}
    />
  )
}
