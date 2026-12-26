'use client'

import React, { useState } from 'react'
import { User, Globe, Save, Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'
import { AvatarUpload } from '@/components/profile/AvatarUpload'
import { useQuickStart } from '@/components/quick-start/QuickStartContext'
import { useApiQuery } from '@/lib/api/hooks'
import { apiPost } from '@/lib/api/client'
import { useDirtyFormGuard, areFormsEqual } from '@/hooks/use-dirty-form-guard'
import { showClientToast } from '@/lib/events/client-event-bus'
import { ProfileUpdateResponse, ProfileGetResponse } from '@/lib/api/contracts/settings'
import { WeeklyGoalCard } from '@/components/settings/WeeklyGoalCard'
import { useRouter } from 'next/navigation'
import { AvatarFrame } from '@/components/avatar/AvatarFrame'
import { FRAME_LABELS, resolveFrame, type FrameKind } from '@/lib/avatar/frames'

function buildProfileData(profile?: ProfileGetResponse['profile']) {
  return {
    name: profile?.name || '',
    avatarUrl: profile?.avatar_url || '',
    bio: profile?.bio || '',
    linkedinUrl: profile?.linkedin_url || '',
    githubUrl: profile?.github_url || '',
    websiteUrl: profile?.website_url || '',
  }
}

function LinkedInIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.25V10.9H6.46M7.86 6.78a1.64 1.64 0 1 0 0 3.28 1.64 1.64 0 0 0 0-3.28z" />
    </svg>
  )
}

function GitHubIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  )
}

function ProfileFormContent({
  profile,
  onSaveSuccess,
}: {
  profile?: ProfileGetResponse['profile']
  onSaveSuccess: () => void
}) {
  const { openQuickStart } = useQuickStart()
  const [persistedData, setPersistedData] = useState(() => buildProfileData(profile))
  const [formData, setFormData] = useState(() => buildProfileData(profile))
  const [saving, setSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const saveCountRef = React.useRef(0)

  const isDirty = !areFormsEqual(formData, persistedData)
  useDirtyFormGuard(isDirty)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    const currentSaveId = ++saveCountRef.current
    setSaving(true)
    setSuccessMessage(false)
    setErrorMessage(null)

    // Links are sent only when edited, so an old one the server would refuse never blocks the save.
    const edited = (key: 'linkedinUrl' | 'githubUrl' | 'websiteUrl') =>
      formData[key] === persistedData[key] ? undefined : formData[key]
    const payload = {
      name: formData.name,
      bio: formData.bio,
      linkedin_url: edited('linkedinUrl'),
      github_url: edited('githubUrl'),
      website_url: edited('websiteUrl'),
    }

    try {
      const result = await apiPost<ProfileUpdateResponse>('/api/settings/profile', payload)

      if (currentSaveId !== saveCountRef.current) return

      if (!result.ok) {
        const errorText = result.error.message
        setErrorMessage(errorText)
        showClientToast('Profile Save Failed', errorText, 'error')
        return
      }

      if (!result.data.success) {
        const errorText = result.data.error || 'Failed to update profile.'
        setErrorMessage(errorText)
        showClientToast('Profile Save Failed', errorText, 'error')
        return
      }

      setPersistedData(formData)
      setSuccessMessage(true)
      showClientToast('Profile Saved', 'Your public profile has been updated.', 'success')
      onSaveSuccess()
      setTimeout(() => setSuccessMessage(false), 3000)
    } catch (err) {
      if (currentSaveId !== saveCountRef.current) return
      const errorText = err instanceof Error ? err.message : 'Network error updating profile.'
      setErrorMessage(errorText)
      showClientToast('Profile Save Failed', errorText, 'error')
    } finally {
      if (currentSaveId === saveCountRef.current) {
        setSaving(false)
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              Public Profile &amp; Info
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Manage your display name, headline, avatar, and social links.
            </p>
          </div>
        </div>

        {/* Avatar Upload */}
        <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2">
          <label className="block text-[11px] font-semibold text-foreground uppercase tracking-wider">
            Profile Photo
          </label>
          <AvatarUpload
            currentAvatarUrl={formData.avatarUrl}
            onUploadSuccess={(url) => setFormData((prev) => ({ ...prev, avatarUrl: url }))}
            onRemove={() => setFormData((prev) => ({ ...prev, avatarUrl: '' }))}
          />
        </div>

        {/* Full Name */}
        <div className="space-y-1">
          <label htmlFor="profile-settings-name" className="block text-xs font-semibold text-foreground">
            Full Name
          </label>
          <input
            id="profile-settings-name"
            type="text"
            autoComplete="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Alex Morgan"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        {/* Bio */}
        <div className="space-y-1">
          <label htmlFor="profile-settings-bio" className="block text-xs font-semibold text-foreground">
            Headline / Bio
          </label>
          <textarea
            id="profile-settings-bio"
            rows={2}
            value={formData.bio}
            onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
            placeholder="Product Manager passionate about AI platforms and user experience..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
          />
        </div>

        {/* Social Links */}
        <div className="space-y-3 pt-2 border-t border-border/60">
          <h3 className="text-[11px] font-semibold text-foreground uppercase tracking-wider">
            Social &amp; Portfolio Links
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="profile-settings-linkedin" className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <LinkedInIcon className="w-3.5 h-3.5 text-sky-600" /> LinkedIn URL
              </label>
              <input
                id="profile-settings-linkedin"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoComplete="url"
                value={formData.linkedinUrl}
                onChange={(e) => setFormData({ ...formData, linkedinUrl: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-settings-github" className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <GitHubIcon className="w-3.5 h-3.5 text-foreground" /> GitHub URL
              </label>
              <input
                id="profile-settings-github"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoComplete="url"
                value={formData.githubUrl}
                onChange={(e) => setFormData({ ...formData, githubUrl: e.target.value })}
                placeholder="https://github.com/username"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-settings-website" className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-success" /> Website URL
              </label>
              <input
                id="profile-settings-website"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoComplete="url"
                value={formData.websiteUrl}
                onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                placeholder="https://yourwebsite.com"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>
        </div>

        {/* Quick Start Tour Reopen */}
        <div className="space-y-2 pt-3 border-t border-border/60">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Product Tour &amp; Workspace Guide
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Need a refresher on Prodily features? Reopen the Quick Start tour anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openQuickStart('manual')}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary/60 transition-all cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Reopen Tour
            </button>
          </div>
        </div>

        {/* Feedback Messages & Save Button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
          <div className="flex-1">
            {successMessage && (
              <span className="text-xs font-semibold text-success flex items-center gap-1.5 animate-in fade-in-0" role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> Profile updated successfully!
              </span>
            )}
            {errorMessage && (
              <span className="text-xs font-semibold text-destructive flex items-center gap-1.5 animate-in fade-in-0" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0" /> {errorMessage}
              </span>
            )}
            {!successMessage && !errorMessage && isDirty && (
              <span className="text-[11px] font-medium text-warning bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-md">
                Unsaved changes
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !isDirty}
            aria-disabled={saving || !isDirty}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-all shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Profile
          </button>
        </div>
      </div>
    </form>
  )
}

interface AvatarFrameResponse {
  success: boolean
  chosen: FrameKind | null
  totalXp: number
  currentStreak: number
  choosable: FrameKind[]
}

const AUTO_ONLY: { kind: FrameKind; hint: string }[] = [
  { kind: 'verified', hint: 'When your portfolio is verified' },
  { kind: 'certified', hint: 'When you finish all 90 lessons' },
  { kind: 'top3', hint: 'During a week you rank top 3' },
]

/**
 * Choose the earned frame shown around your avatar (lib/avatar/frames.ts).
 * "Automatic" shows the highest frame you hold; the rarer frames appear on their own.
 */
function AvatarFramePicker() {
  const router = useRouter()
  const { data, mutate } = useApiQuery<AvatarFrameResponse>('/api/settings/avatar-frame')
  const [saving, setSaving] = useState<string | null>(null)
  if (!data?.success) return null

  const signals = { totalXp: data.totalXp, currentStreak: data.currentStreak, isFellow: data.choosable.includes('fellow') }
  const options: { value: FrameKind | null; label: string }[] = [
    { value: null, label: 'Automatic' },
    ...data.choosable.map((kind) => ({ value: kind, label: FRAME_LABELS[kind] })),
  ]

  async function choose(value: FrameKind | null) {
    setSaving(value ?? 'auto')
    const res = await apiPost<{ success: boolean }>('/api/settings/avatar-frame', { frame: value })
    setSaving(null)
    if (res.ok) {
      await mutate()
      router.refresh()
      showClientToast('Frame updated', 'Your avatar frame is saved.', 'success')
    } else {
      showClientToast('Frame not saved', res.error.message, 'error')
    }
  }

  return (
    <section className="rounded-xl border border-border/70 bg-card p-5 shadow-2xs space-y-4" aria-labelledby="avatar-frame-heading">
      <div className="border-b border-border/60 pb-3">
        <h2 id="avatar-frame-heading" className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          Avatar frame
        </h2>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Frames are earned. Pick the one you want people to see.
        </p>
      </div>
      <div role="radiogroup" aria-label="Avatar frame" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {options.map((option) => {
          const selected = (data.chosen ?? null) === option.value
          const frame = resolveFrame(signals, option.value)
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving !== null}
              onClick={() => void choose(option.value)}
              className={`flex flex-col items-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors ${
                selected ? 'border-primary bg-primary/5 text-foreground' : 'border-border/60 text-muted-foreground hover:bg-muted/30'
              }`}
            >
              <AvatarFrame frame={frame} size={64} motion="quiet">
                <span className="w-full h-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                  {option.value === null ? 'A' : FRAME_LABELS[option.value][0]}
                </span>
              </AvatarFrame>
              <span>{saving === (option.value ?? 'auto') ? 'Saving' : option.label}</span>
            </button>
          )
        })}
      </div>
      <ul className="space-y-1 text-[11px] text-muted-foreground">
        {AUTO_ONLY.map((item) => (
          <li key={item.kind}>
            <span className="font-semibold text-foreground">{FRAME_LABELS[item.kind]}</span>: appears automatically. {item.hint}.
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ProfileSettingsTab() {
  const { data, isLoading, mutate } = useApiQuery<ProfileGetResponse>('/api/settings/profile')

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <span>Loading profile settings...</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <WeeklyGoalCard />
      <AvatarFramePicker />
      <ProfileFormContent
        key={data?.profile?.name ?? 'empty'}
        profile={data?.profile}
        onSaveSuccess={() => void mutate()}
      />
    </div>
  )
}
