'use client'

import React, { useState, useEffect } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BUTTON_PRIMARY, FIELD, FIELD_LABEL, SHEET } from '@/components/marketing/styles'
import { apiGet, apiPost } from '@/lib/api/client'
import { cn } from '@/lib/utils'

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
    <form onSubmit={handleSubmit} method="post" className={cn(SHEET, 'space-y-5 p-6 sm:p-12')}>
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
        <div>
          <label htmlFor="contact-name" className={FIELD_LABEL}>
            Your name <span className="text-danger">*</span>
          </label>
          <Input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
            className={cn(FIELD, 'h-auto')}
          />
        </div>

        <div>
          <label htmlFor="contact-email" className={FIELD_LABEL}>
            Your email <span className="text-danger">*</span>
          </label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@example.com"
            className={cn(FIELD, 'h-auto')}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-subject" className={FIELD_LABEL}>
          Subject <span className="text-danger">*</span>
        </label>
        <Input
          id="contact-subject"
          name="subject"
          type="text"
          autoComplete="off"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Question about the Module 4 capstone"
          className={cn(FIELD, 'h-auto')}
        />
      </div>

      <div>
        <label htmlFor="contact-category" className={FIELD_LABEL}>
          Topic category
        </label>
        <select id="contact-category" name="category" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(FIELD, 'select-chevron cursor-pointer pr-11')}>
          <option value="general">General inquiry</option>
          <option value="curriculum">Curriculum or content</option>
          <option value="bug">Technical issue or bug</option>
          <option value="partnership">Partnership or press</option>
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className={FIELD_LABEL}>
          Message <span className="text-danger">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can we help you?"
          className={cn(FIELD, 'min-h-40 py-3 leading-relaxed')}
        />
      </div>

      <Button type="submit" loading={loading} disabled={loading} className={cn(BUTTON_PRIMARY, 'h-auto')}>
        <span>{loading ? 'Sending message…' : 'Send message'}</span>
      </Button>
    </form>
  )
}
