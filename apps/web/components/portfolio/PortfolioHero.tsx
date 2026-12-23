import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Globe, UserCheck } from 'lucide-react'
import type { PublicPortfolioPayload } from '@/lib/portfolio/portfolio-db'
import { ShareButton } from '@/components/portfolio/ShareButton'
import { validateOptionalUrl } from '@/lib/portfolio/portfolio'
import { AvatarFrame } from '@/components/avatar/AvatarFrame'
import { resolveFrame } from '@/lib/avatar/frames'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { BUTTON_PRIMARY, EYEBROW, SHADOW_PAPER } from '@/components/marketing/styles'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

interface PortfolioHeroProps {
  user: PublicPortfolioPayload['user']
  /** Every lesson finished, the condition for the full-curriculum certificate. */
  hasFullCertificate?: boolean
  /** The learner's chosen frame, when they picked one in Settings. */
  avatarFrame?: string | null
  /** Published capstones, shown as a fact when given. */
  capstonesCount?: number
}

function LinkedInIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.25V10.9H6.46M7.86 6.74a1.64 1.64 0 1 0 0 3.28 1.64 1.64 0 0 0 0-3.28Z" />
    </svg>
  )
}

function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.1-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
    </svg>
  )
}

/** White bar at the top of the public portfolio and certificate pages: logo, address, one action. */
export function PortfolioTopBar({
  address,
  actionLabel = 'Build your own, free',
  className,
}: {
  address?: string
  actionLabel?: string
  className?: string
}) {
  return (
    <div className={cn('absolute inset-x-0 top-0 z-10 mx-auto w-full max-w-[1424px] px-2 pt-2 sm:px-3', className)}>
      <div className="flex min-h-[4.25rem] items-center justify-between gap-3 rounded-[1.25rem] border border-border bg-surface px-4 sm:rounded-[1.5rem] sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/"
            aria-label={`Go to ${BRAND.fullName} homepage`}
            className="inline-flex shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <BrandLogo variant="mark-prodily" size="sm" />
          </Link>
          {address ? <span className="min-w-0 truncate text-[0.875rem] text-ink-muted max-md:hidden">{address}</span> : null}
        </div>
        <Link href="/signup" className={cn(BUTTON_PRIMARY, 'min-h-11 shrink-0 px-4 text-[0.9375rem] sm:px-5')}>
          {actionLabel}
        </Link>
      </div>
    </div>
  )
}

const PILL = 'inline-flex min-h-10 items-center rounded-[0.75rem] bg-surface px-4 text-[0.9375rem] font-medium text-foreground'
const SOCIAL =
  'flex size-11 items-center justify-center rounded-[0.75rem] bg-surface text-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background'

export function PortfolioHero({ user, hasFullCertificate = false, avatarFrame = null, capstonesCount }: PortfolioHeroProps) {
  const { name, username, bio, avatarUrl, linkedinUrl, githubUrl, websiteUrl, currentStreak, totalXp, levelInfo } = user

  const getInitials = (text: string) => {
    return text
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase()
  }

  const isSafeLinkedIn = linkedinUrl && validateOptionalUrl(linkedinUrl) ? linkedinUrl : null
  const isSafeGitHub = githubUrl && validateOptionalUrl(githubUrl) ? githubUrl : null
  const isSafeWebsite = websiteUrl && validateOptionalUrl(websiteUrl) ? websiteUrl : null

  return (
    <header className="bg-tint rounded-b-[1.75rem] pb-8 pt-[6.5rem] sm:rounded-b-[3rem] sm:pb-12 sm:pt-32">
      <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-14 lg:px-6">
        <div className="min-w-0 max-lg:order-last">
          <p className={cn(EYEBROW, 'flex flex-wrap items-center gap-x-2.5 gap-y-1 text-tint')}>
            <span aria-hidden="true" className="h-1.5 w-5 shrink-0 rounded-full bg-primary" />
            Product Management Portfolio
            <span className="font-mono text-[0.8125rem] font-medium normal-case tracking-normal text-ink-muted">@{username}</span>
          </p>

          <h1 className="mt-4 flex flex-wrap items-center gap-x-3 font-display text-[clamp(2.5rem,5.6vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.04em] text-foreground [overflow-wrap:anywhere]">
            {name}
            {user.isPortfolioVerified && (
              <span title="Profile complete" role="img" aria-label="Profile complete">
                <UserCheck className="size-7 shrink-0 text-primary sm:size-9" aria-hidden="true" />
              </span>
            )}
          </h1>

          {user.isFellow && (
            <p className="mt-2 text-[1.0625rem] font-semibold text-tint">Product Management Fellow at Prodily</p>
          )}

          {bio && (
            <p className="mt-4 max-w-[56ch] text-[1.125rem] leading-relaxed text-foreground/80 text-pretty [overflow-wrap:anywhere]">{bio}</p>
          )}

          <ul className="mt-6 flex flex-wrap gap-2">
            {typeof capstonesCount === 'number' && capstonesCount > 0 && (
              <li className={PILL}>
                {capstonesCount} capstone{capstonesCount === 1 ? '' : 's'} published
              </li>
            )}
            {user.isFellow && (
              <li className={cn(PILL, 'bg-[color-mix(in_srgb,var(--color-accent)_28%,var(--color-surface))]')}>Product Management Fellow</li>
            )}
            {hasFullCertificate && <li className={PILL}>Every lesson finished</li>}
            <li className={PILL}>Level {levelInfo.level}</li>
            <li className={PILL}>{totalXp.toLocaleString()} Total XP</li>
            <li className={PILL}>{currentStreak} Day Streak</li>
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <ShareButton username={username} name={name} />
            {isSafeLinkedIn && (
              <a href={isSafeLinkedIn} target="_blank" rel="noopener noreferrer" className={SOCIAL} title={`${name}'s LinkedIn Profile`} aria-label={`${name}'s LinkedIn Profile`}>
                <LinkedInIcon className="size-5" />
              </a>
            )}
            {isSafeGitHub && (
              <a href={isSafeGitHub} target="_blank" rel="noopener noreferrer" className={SOCIAL} title={`${name}'s GitHub Profile`} aria-label={`${name}'s GitHub Profile`}>
                <GitHubIcon className="size-5" />
              </a>
            )}
            {isSafeWebsite && (
              <a href={isSafeWebsite} target="_blank" rel="noopener noreferrer" className={SOCIAL} title={`${name}'s Personal Website`} aria-label={`${name}'s Personal Website`}>
                <Globe className="size-5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* The learner's avatar inside its earned frame (lib/avatar/frames.ts), on a warm panel. */}
        <div className="grid min-h-[12rem] place-items-center rounded-[1.5rem] bg-[color-mix(in_srgb,var(--color-accent)_22%,var(--color-surface))] sm:rounded-[2rem] lg:min-h-[19rem]">
          <AvatarFrame
            size={144}
            motion="full"
            frame={resolveFrame(
              {
                totalXp: user.totalXp,
                currentStreak: user.currentStreak,
                isFellow: user.isFellow,
                isPortfolioVerified: user.isPortfolioVerified,
                hasFullCertificate,
              },
              avatarFrame
            )}
          >
            <div className={cn('relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-primary/10', SHADOW_PAPER)}>
              {avatarUrl ? (
                <Image src={avatarUrl} alt={`${name}'s avatar`} fill unoptimized className="object-cover" sizes="144px" />
              ) : (
                <span className="font-display text-4xl font-extrabold text-primary">{getInitials(name || username)}</span>
              )}
            </div>
          </AvatarFrame>
        </div>
      </div>
    </header>
  )
}
