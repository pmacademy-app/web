'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import type {
  PortfolioSettingsData,
  PortfolioSectionId,
  LearnerSubmittedCapstoneSummary,
} from '@/lib/portfolio/portfolio-db'
import { DEFAULT_PORTFOLIO_LAYOUT } from '@/lib/portfolio/portfolio'
import { portfolioOgCardPath } from '@/lib/og/card-paths'
import { calculatePortfolioReadiness, calculatePortfolioVerification } from '@/lib/portfolio/portfolio-readiness'
import { PortfolioReadinessCard } from '@/components/settings/PortfolioReadinessCard'
import { PortfolioVerificationCard } from '@/components/settings/PortfolioVerificationCard'
import { FellowRequestCard } from '@/components/settings/FellowRequestCard'
import {
  trackPortfolioLayoutUpdated,
  trackPortfolioFeaturedCapstoneSet,
} from '@/lib/analytics'
import { useApiQuery } from '@/lib/api/hooks'
import { apiPost } from '@/lib/api/client'
import { AvatarUpload } from '@/components/profile/AvatarUpload'
import {
  User,
  Globe,
  Lock,
  Link as LinkIcon,
  Check,
  AlertCircle,
  Save,
  Loader2,
  ExternalLink,
  Layers,
  Sparkles,
  Eye,
  ArrowUp,
  ArrowDown,
  Share2,
} from 'lucide-react'

function LinkedInIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.25V10.9H6.46M7.86 6.74a1.64 1.64 0 1 0 0 3.28 1.64 1.64 0 0 0 0-3.28Z" />
    </svg>
  )
}

function GitHubIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.1-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
    </svg>
  )
}

const SECTION_DESCRIPTIONS: Record<string, { label: string; description: string }> = {
  radar: {
    label: 'Skill Radar Overview',
    description: 'Dynamic 7-cluster competency evaluation & score breakdown.',
  },
  capstones: {
    label: 'Applied Capstones',
    description: 'Submitted applied projects & retrospectives.',
  },
  progress: {
    label: 'Curriculum Progress',
    description: 'Sequential completion percentage across the 90-lesson curriculum.',
  },
  achievements: {
    label: 'Achievements & Badges',
    description: 'Earned milestone badges and curriculum achievement records.',
  },
}

import { useDirtyFormGuard, areFormsEqual } from '@/hooks/use-dirty-form-guard'
import { showClientToast } from '@/lib/events/client-event-bus'

function buildPortfolioData(settings?: PortfolioSettingsData): PortfolioSettingsData {
  return {
    username: settings?.username || '',
    name: settings?.name || '',
    bio: settings?.bio || '',
    avatarUrl: settings?.avatarUrl || '',
    linkedinUrl: settings?.linkedinUrl || '',
    githubUrl: settings?.githubUrl || '',
    websiteUrl: settings?.websiteUrl || '',
    isPortfolioPublic: settings?.isPortfolioPublic ?? true,
    showInDirectory: settings?.showInDirectory,
    portfolioLayout: settings?.portfolioLayout || DEFAULT_PORTFOLIO_LAYOUT,
    featuredCapstoneId: settings?.featuredCapstoneId || null,
    portfolioViewCount: settings?.portfolioViewCount || 0,
    verificationOverride: settings?.verificationOverride || null,
  }
}

function PortfolioSettingsFormContent({
  initialSettings,
  initialSubmittedCapstones,
  onSaveSuccess,
}: {
  initialSettings?: PortfolioSettingsData
  initialSubmittedCapstones?: LearnerSubmittedCapstoneSummary[]
  onSaveSuccess: () => void
}) {
  const [persistedSettings, setPersistedSettings] = useState<PortfolioSettingsData>(() =>
    buildPortfolioData(initialSettings)
  )
  const [formData, setFormData] = useState<PortfolioSettingsData>(() =>
    buildPortfolioData(initialSettings)
  )
  const saveCountRef = React.useRef(0)

  const isDirty = !areFormsEqual(formData, persistedSettings)
  useDirtyFormGuard(isDirty)

  const [submittedCapstones] = useState<LearnerSubmittedCapstoneSummary[]>(
    initialSubmittedCapstones || []
  )
  const [saving, setSaving] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleChange = (field: keyof PortfolioSettingsData, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrorMsg(null)
    setSuccessMsg(null)
  }

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const activeLayout = (formData.portfolioLayout || DEFAULT_PORTFOLIO_LAYOUT).filter((s) => s !== 'hero')
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= activeLayout.length) return

    const newLayout = [...activeLayout]
    const temp = newLayout[index]
    newLayout[index] = newLayout[targetIndex]
    newLayout[targetIndex] = temp

    const fullLayout: PortfolioSectionId[] = ['hero', ...newLayout]
    setFormData((prev) => ({ ...prev, portfolioLayout: fullLayout }))
    trackPortfolioLayoutUpdated(fullLayout)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    const currentSaveId = ++saveCountRef.current
    setSaving(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const result = await apiPost<{ settings: PortfolioSettingsData }>('/api/settings/portfolio', formData)

      if (currentSaveId !== saveCountRef.current) return

      if (!result.ok) {
        const errorText = result.error.message
        setErrorMsg(errorText)
        showClientToast('Portfolio Save Failed', errorText, 'error')
        return
      }

      const updated = result.data?.settings ? { ...formData, ...result.data.settings } : formData
      setFormData(updated)
      setPersistedSettings(updated)
      setSuccessMsg('Portfolio settings and layout updated successfully!')
      showClientToast('Portfolio Saved', 'Portfolio settings and layout updated successfully!', 'success')
      onSaveSuccess()

      if (formData.featuredCapstoneId) {
        const feat = submittedCapstones.find((c) => c.id === formData.featuredCapstoneId)
        trackPortfolioFeaturedCapstoneSet(feat?.moduleSlug)
      }
      if (formData.portfolioLayout) {
        trackPortfolioLayoutUpdated(formData.portfolioLayout)
      }
    } catch (err) {
      if (currentSaveId !== saveCountRef.current) return
      const errorText = err instanceof Error ? err.message : 'Network error updating portfolio.'
      setErrorMsg(errorText)
      showClientToast('Portfolio Save Failed', errorText, 'error')
    } finally {
      if (currentSaveId === saveCountRef.current) {
        setSaving(false)
      }
    }
  }

  // Links and readiness follow the saved handle: a typed or suggested one has no page yet.
  const savedUsername = persistedSettings.username
  const suggestedUsername = initialSettings?.suggestedUsername
  const publicCapstonesCount = submittedCapstones.filter((c) => c.isPublic).length
  const readiness = calculatePortfolioReadiness({
    name: formData.name,
    username: savedUsername,
    bio: formData.bio,
    avatarUrl: formData.avatarUrl,
    linkedinUrl: formData.linkedinUrl,
    githubUrl: formData.githubUrl,
    websiteUrl: formData.websiteUrl,
    isPortfolioPublic: formData.isPortfolioPublic,
    publicCapstonesCount,
  })
  const verification = calculatePortfolioVerification(
    readiness,
    { linkedinUrl: formData.linkedinUrl, githubUrl: formData.githubUrl, websiteUrl: formData.websiteUrl },
    formData.verificationOverride ?? null
  )
  const hasAvatarForVerification = readiness.items.find((i) => i.id === 'avatar')?.isComplete ?? false
  const hasBioForVerification = readiness.items.find((i) => i.id === 'bio')?.isComplete ?? false

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-success flex items-center gap-2 font-bold">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Portfolio Sharing Readiness Checklist (Owner Only) */}
      <PortfolioReadinessCard
        readiness={readiness}
        username={savedUsername}
        isPublic={formData.isPortfolioPublic}
      />

      {/* Automatic Portfolio Verification — becomes active as soon as criteria are met, no request needed */}
      <PortfolioVerificationCard
        verification={verification}
        hasAvatar={hasAvatarForVerification}
        hasBio={hasBioForVerification}
      />

      {/* PM Fellow Request (server-verified eligibility, independent of unsaved draft edits above) */}
      <FellowRequestCard />

      {/* Public / Private Toggle */}
      <div id="visibility-toggle" tabIndex={-1} className="rounded-2xl border border-border bg-card p-6 space-y-4 focus:outline-none focus:ring-2 focus:ring-primary/40">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2">
              {formData.isPortfolioPublic ? (
                <Globe className="w-4 h-4 text-success" />
              ) : (
                <Lock className="w-4 h-4 text-warning" />
              )}
              <span>Portfolio Visibility</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              {!formData.isPortfolioPublic
                ? 'Your portfolio is hidden from public view and search engine indexing.'
                : savedUsername
                  ? 'Your portfolio is public and accessible at /p/' + savedUsername
                  : 'Your portfolio is set to public. It has no link until you save a username.'}
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              id="setting-visibility-toggle"
              type="checkbox"
              role="switch"
              aria-checked={formData.isPortfolioPublic}
              aria-label="Toggle portfolio public visibility"
              checked={formData.isPortfolioPublic}
              onChange={(e) => handleChange('isPortfolioPublic', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-secondary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
          </label>
        </div>

        {formData.showInDirectory !== undefined && (
          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold font-serif text-foreground">Show me on the learners page</h3>
              <p id="setting-directory-help" className="text-xs text-muted-foreground">
                {formData.isPortfolioPublic
                  ? 'Lists your name, photo, level, badges and lessons finished on the public Prodily learners page and homepage. You appear once you have a username and one finished lesson.'
                  : 'You are not listed while your portfolio is private.'}
              </p>
            </div>

            <label className="relative inline-flex shrink-0 items-center cursor-pointer">
              <input
                id="setting-directory-toggle"
                type="checkbox"
                role="switch"
                aria-checked={formData.showInDirectory}
                aria-label="Show me on the learners page"
                aria-describedby="setting-directory-help"
                checked={formData.showInDirectory}
                onChange={(e) => handleChange('showInDirectory', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-secondary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
            </label>
          </div>
        )}
      </div>

      {/* Identity & Basic Profile */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2 border-b border-border pb-3">
          <User className="w-4 h-4 text-primary" /> Profile Identity
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Username */}
          <div className="space-y-1.5">
            <label htmlFor="setting-username" className="text-xs font-bold text-foreground block">
              Portfolio Handle / Username
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs text-muted-foreground font-mono">
                /p/
              </span>
              <input
                id="setting-username"
                type="text"
                autoComplete="username"
                value={formData.username}
                onChange={(e) => handleChange('username', e.target.value)}
                placeholder="johndoe"
                required
                className="w-full pl-10 pr-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">3–30 characters, letters, numbers, and hyphens.</p>
            {!savedUsername && (
              <div className="rounded-lg border border-border bg-secondary/50 p-3 text-[11px] text-muted-foreground space-y-1">
                <p className="font-bold text-foreground">Claim your link</p>
                <p>Enter a username and save. If your portfolio is set to public, anyone with the link can see it.</p>
                {suggestedUsername && formData.username !== suggestedUsername && (
                  <button
                    type="button"
                    data-track="Use suggested username"
                    onClick={() => handleChange('username', suggestedUsername)}
                    className="font-bold text-primary hover:underline cursor-pointer"
                  >
                    Use &quot;{suggestedUsername}&quot;
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Display Name */}
          <div className="space-y-1.5">
            <label htmlFor="setting-name" className="text-xs font-bold text-foreground block">
              Display Name
            </label>
            <input
              id="setting-name"
              type="text"
              autoComplete="name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="John Doe"
              required
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        {/* Bio */}
        <div className="space-y-1.5">
          <label htmlFor="setting-bio" className="text-xs font-bold text-foreground block">
            Bio / Professional Headline
          </label>
          <textarea
            id="setting-bio"
            value={formData.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
            rows={3}
            placeholder="Product Manager passionate about user discovery, B2B SaaS growth, and data-driven execution."
            className="w-full p-3 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 leading-relaxed resize-y"
          />
        </div>

        {/* Avatar Upload */}
        <div id="setting-avatar-section" tabIndex={-1} className="p-4 rounded-xl border border-border bg-card/40 space-y-3 focus:outline-none focus:ring-2 focus:ring-primary/40">
          <label className="text-xs font-bold text-foreground block uppercase tracking-wider">
            Profile Photo
          </label>
          <AvatarUpload
            currentAvatarUrl={formData.avatarUrl}
            onUploadSuccess={(url) => handleChange('avatarUrl', url)}
            onRemove={() => handleChange('avatarUrl', '')}
          />
        </div>
      </div>

      {/* Social Links */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2 border-b border-border pb-3">
          <Globe className="w-4 h-4 text-primary" /> Social & Professional Links
        </h3>

        <div className="space-y-3">
          {/* LinkedIn */}
          <div className="space-y-1.5">
            <label htmlFor="setting-linkedin" className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <LinkedInIcon className="w-3.5 h-3.5 text-info" /> LinkedIn Profile URL
            </label>
            <input
              id="setting-linkedin"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="url"
              value={formData.linkedinUrl}
              onChange={(e) => handleChange('linkedinUrl', e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
          </div>

          {/* GitHub */}
          <div className="space-y-1.5">
            <label htmlFor="setting-github" className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <GitHubIcon className="w-3.5 h-3.5 text-foreground" /> GitHub Profile URL
            </label>
            <input
              id="setting-github"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="url"
              value={formData.githubUrl}
              onChange={(e) => handleChange('githubUrl', e.target.value)}
              placeholder="https://github.com/username"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
          </div>

          {/* Website */}
          <div className="space-y-1.5">
            <label htmlFor="setting-website" className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-primary" /> Personal Website / Portfolio URL
            </label>
            <input
              id="setting-website"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="url"
              value={formData.websiteUrl}
              onChange={(e) => handleChange('websiteUrl', e.target.value)}
              placeholder="https://yourwebsite.com"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Featured Deliverable Selection */}
      <div id="featured-capstone-section" tabIndex={-1} className="rounded-2xl border border-border bg-card p-6 space-y-4 focus:outline-none focus:ring-2 focus:ring-primary/40">
        <div className="border-b border-border pb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-warning" /> Featured Deliverable Spotlight
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
            Proof-of-Work Pinning
          </span>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Feature one of your submitted module capstones in a prominent showcase card at the top of your public portfolio.
        </p>

        <div className="space-y-1.5">
          <label htmlFor="setting-featured-capstone" className="text-xs font-bold text-foreground block">
            Select Featured Capstone Project
          </label>

          {submittedCapstones.length > 0 ? (
            <select
              id="setting-featured-capstone"
              value={formData.featuredCapstoneId || ''}
              onChange={(e) => handleChange('featuredCapstoneId', e.target.value || null)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-base md:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">None (Display standard chronological portfolio)</option>
              {submittedCapstones.map((cap) => (
                <option key={cap.id} value={cap.id}>
                  Module {cap.moduleNumber.toString().padStart(2, '0')}: {cap.title} ({cap.deliverableType}) {cap.isPublic ? '' : '[Private]'}
                </option>
              ))}
            </select>
          ) : (
            <div className="p-3 rounded-lg border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
              You haven&apos;t submitted any module capstones yet. Complete a module capstone to feature it on your portfolio.
            </div>
          )}

          <p className="text-[11px] text-muted-foreground pt-1">
            Privacy note: If a featured deliverable is marked private or restricted by safety moderation, it will not be displayed on your public portfolio.
          </p>
        </div>
      </div>

      {/* Portfolio Section Layout Ordering */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="border-b border-border pb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" /> Portfolio Section Ordering
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
            Layout Customization
          </span>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Customize the order of sections on your public portfolio page. The Identity Hero header is always anchored at the top.
        </p>

        <div className="space-y-2">
          {((formData.portfolioLayout || DEFAULT_PORTFOLIO_LAYOUT).filter((s) => s !== 'hero')).map((sectionKey, index, arr) => {
            const info = SECTION_DESCRIPTIONS[sectionKey] || {
              label: sectionKey,
              description: 'Portfolio content section',
            }

            return (
              <div
                key={sectionKey}
                className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card/60 gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-[11px] font-mono font-bold text-muted-foreground">
                    {index + 1}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">{info.label}</h4>
                    <p className="text-[11px] text-muted-foreground">{info.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveSection(index, 'up')}
                    aria-label={`Move ${info.label} up`}
                    className="p-2 min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-border hover:bg-secondary text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === arr.length - 1}
                    onClick={() => moveSection(index, 'down')}
                    aria-label={`Move ${info.label} down`}
                    className="p-2 min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-border hover:bg-secondary text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Portfolio Visitor Analytics & Social Card */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="border-b border-border pb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold font-serif text-foreground flex items-center gap-2">
            <Eye className="w-4 h-4 text-success" /> Visitor Engagement &amp; Social Sharing
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
            Public Metrics
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-border bg-background space-y-1">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Lifetime Portfolio Visitors
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-foreground">
                {(formData.portfolioViewCount || 0).toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground">unique views</span>
            </div>
            <p className="text-[11px] text-muted-foreground pt-1">
              Counts views on your public portfolio page. Private portfolios do not increment views.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-background space-y-2 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Dynamic OpenGraph Card
              </span>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                When you share your portfolio on LinkedIn, X, or Slack, a rich 1200x630 dynamic preview card is automatically displayed.
              </p>
            </div>

            {savedUsername && (
              <a
                href={portfolioOgCardPath(savedUsername)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Inspect Dynamic Social Preview Card</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Links Bar & Bottom Save */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-4">
          {savedUsername && (
            <a
              href={`/p/${savedUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              <span>Preview Public Portfolio</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <a
            href="/progress"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-warning hover:underline"
          >
            <span>View Progress &amp; Certificates</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {successMsg && (
            <span className="text-xs font-bold text-success flex items-center gap-1 animate-in fade-in-0" role="status">
              <Check className="w-4 h-4 shrink-0" />
              <span>Saved successfully!</span>
            </span>
          )}
          {errorMsg && (
            <span className="text-xs font-bold text-destructive flex items-center gap-1 animate-in fade-in-0" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </span>
          )}
          {!successMsg && !errorMsg && isDirty && (
            <span className="text-[11px] font-medium text-warning bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-md text-center">
              Unsaved changes
            </span>
          )}
          <button
            type="submit"
            disabled={saving || !isDirty}
            aria-disabled={saving || !isDirty}
            className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Portfolio Settings</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  )
}

export function PortfolioSettingsForm() {
  const router = useRouter()
  const { data, isLoading, mutate } = useApiQuery<{
    settings: PortfolioSettingsData
    submittedCapstones: LearnerSubmittedCapstoneSummary[]
  }>('/api/settings/portfolio')

  if (isLoading && !data) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center text-xs text-muted-foreground flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="font-medium">Loading portfolio settings &amp; sharing readiness...</span>
      </div>
    )
  }

  return (
    <PortfolioSettingsFormContent
      key={data?.settings?.username ?? 'loaded'}
      initialSettings={data?.settings}
      initialSubmittedCapstones={data?.submittedCapstones}
      onSaveSuccess={() => {
        void mutate()
        // The (app) layout persists across client navigation, so the sidebar's portfolio
        // item (label/href derived from username + visibility) would otherwise stay stale
        // until a hard reload. Re-render the server layout with the saved profile.
        router.refresh()
      }}
    />
  )
}
