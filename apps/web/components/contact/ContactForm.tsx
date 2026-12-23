'use client'

import React, { useState, useEffect } from 'react'
import { ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FIELD } from '@/components/marketing/styles'
import { apiGet, apiPost } from '@/lib/api/client'
import { cn } from '@/lib/utils'

const LABEL = 'block text-[0.9375rem] font-semibold text-foreground'

export function ContactForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('general')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  // Fetch session data to pre-fill user name/email if logged in
  useEffect(() => {
    let mounted = true
    const checkSession = async () => {
      try {
        const res = await apiGet<{ user?: { email?: string; full_name?: string } }>('/api/auth/session')
        if (mounted && res.ok && res.data.user) {
          if (res.data.user.email) setEmail(res.data.user.email)
          if (res.data.user.full_name) setName(res.data.user.full_name)
        }
      } catch {
        // Ignored for anonymous visitors
      }
    }
    void checkSession()
    return () => {
      mounted = false
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const res = await apiPost<{ success?: boolean; error?: string }>('/api/contact', {
        name,
        email,
        subject,
        category,
        message,
      })

      if (res.ok && res.data.success) {
        setSuccess(true)
        setMessage('')
        setSubject('')
      } else {
        const errorMsg = res.ok
          ? res.data.error || 'Failed to submit contact message. Please try again.'
          : res.error.message || 'Failed to submit contact message. Please try again.'
        setError(errorMsg)
      }
    } catch (err) {
      console.error('[ContactForm] Error submitting contact message:', err)
      setError('An unexpected network error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} method="post" className="space-y-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-9 lg:p-12">
      <div>
        <h2 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-[2.125rem]">Send us a message</h2>
        <p className="mt-2 text-[1rem] text-ink-muted">Tell us what you need help with and we&apos;ll respond at the email address you provide.</p>
      </div>

      {success && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-success-bg p-4 text-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Message sent</p>
            <p className="mt-0.5 text-[1rem] text-foreground/80">
              Thank you for reaching out. We received your message and will respond to <strong>{email}</strong> shortly.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-danger-bg p-4 text-danger">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Submission error</p>
            <p className="mt-0.5 text-[1rem] text-foreground/80">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="contact-name" className={LABEL}>
            Your name <span className="text-danger">*</span>
          </label>
          <Input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
            className={cn(FIELD, 'h-auto')}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="contact-email" className={LABEL}>
            Your email <span className="text-danger">*</span>
          </label>
          <Input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@example.com"
            className={cn(FIELD, 'h-auto')}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="contact-subject" className={LABEL}>
          Subject <span className="text-danger">*</span>
        </label>
        <Input
          id="contact-subject"
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Question regarding Module 4 Capstone"
          className={cn(FIELD, 'h-auto')}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="contact-category" className={LABEL}>
          Topic category
        </label>
        <select id="contact-category" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(FIELD, 'cursor-pointer')}>
          <option value="general">General Inquiry</option>
          <option value="curriculum">Curriculum / Content</option>
          <option value="bug">Technical Issue / Bug</option>
          <option value="partnership">Partnership / Press</option>
        </select>
      </div>

      <div className="space-y-2">
        <label htmlFor="contact-message" className={LABEL}>
          Message <span className="text-danger">*</span>
        </label>
        <textarea
          id="contact-message"
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can we help you?"
          className={cn(FIELD, 'min-h-40 py-3 leading-relaxed')}
        />
      </div>

      <Button type="submit" loading={loading} disabled={loading} className="h-auto min-h-[3.125rem] rounded-[0.875rem] px-6 text-[1rem] font-bold">
        <span>{loading ? 'Sending message...' : 'Send message'}</span>
        {!loading && <ArrowRight className="size-4" aria-hidden="true" />}
      </Button>
    </form>
  )
}
