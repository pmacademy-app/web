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
import { BUTTON_SECONDARY, BUTTON_SMALL, SHADOW_PAPER } from '@/components/marketing/styles'
import { SkyFrame } from '@/components/marketing/site/page-parts'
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
  /** The portfolio's public address, shown in the top bar. */
  address?: string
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

/** White bar at the top of the public portfolio: logo, address, one action. */
export function PortfolioTopBar({ address }: { address?: string }) {
  return (
    <div className="mx-auto flex h-[3.75rem] w-full max-w-[1200px] items-center justify-between gap-3 rounded-[0.9375rem] bg-surface pl-4 pr-1.5 text-foreground md:h-[4.25rem] md:rounded-[1.125rem] md:pl-[1.375rem] md:pr-3">
      <Link
        href="/"
        aria-label={`Go to ${BRAND.fullName} homepage`}
        className="inline-flex min-h-11 shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <BrandLogo variant="mark-prodily" size="sm" />
      </Link>
      {address ? <span className="min-w-0 truncate text-[0.875rem] text-ink-muted max-md:hidden">{address}</span> : null}
      <Link href="/signup" className={cn(BUTTON_SECONDARY, BUTTON_SMALL, 'shrink-0 max-[359px]:px-2.5 max-[359px]:text-[0.8125rem]')}>
        Build your own, free
      </Link>
    </div>
  )
}

const PILL = 'inline-flex min-h-9 items-center rounded-[0.75rem] bg-surface px-3.5 text-[0.875rem] font-medium text-foreground'
const SOCIAL =
  'flex size-11 items-center justify-center rounded-[0.75rem] border border-border text-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

export function PortfolioHero({ user, hasFullCertificate = false, avatarFrame = null, capstonesCount = 0, address }: PortfolioHeroProps) {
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

  const lead =
    bio ||
    (capstonesCount > 0
      ? `${capstonesCount} product document${capstonesCount === 1 ? '' : 's'}, written during the Prodily curriculum.`
      : null)

  const isSafeLinkedIn = linkedinUrl && validateOptionalUrl(linkedinUrl) ? linkedinUrl : null
  const isSafeGitHub = githubUrl && validateOptionalUrl(githubUrl) ? githubUrl : null
  const isSafeWebsite = websiteUrl && validateOptionalUrl(websiteUrl) ? websiteUrl : null

  return (
    <header className="pt-2 md:pt-4">
      <SkyFrame picture="head" className="px-2 pb-[6rem] pt-2 text-center md:pb-[9.5rem] md:pt-4">
        <PortfolioTopBar address={address} />
        <div className="mx-auto max-w-[56rem] px-2 pt-10 md:pt-14">
          {/* The learner's avatar inside its earned frame (lib/avatar/frames.ts). */}
          <div className="flex justify-center">
          <AvatarFrame
            size={112}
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
                <Image src={avatarUrl} alt={`${name}'s avatar`} fill unoptimized className="object-cover" sizes="112px" />
              ) : (
                <span className="font-display text-3xl font-extrabold text-primary">{getInitials(name || username)}</span>
              )}
            </div>
          </AvatarFrame>
          </div>

          <h1 className="mt-6 font-display text-[clamp(2.125rem,5vw,4.5rem)] font-bold leading-[1.06] tracking-[-0.035em] text-surface text-balance [overflow-wrap:anywhere]">
            {name}
            {user.isPortfolioVerified && (
              <span title="Profile complete" role="img" aria-label="Profile complete" className="ml-3 inline-block align-middle">
                <UserCheck className="size-7 text-sky-ink sm:size-9" aria-hidden="true" />
              </span>
            )}
          </h1>
          <p className="mt-2 text-[0.875rem] font-medium text-sky-ink [overflow-wrap:anywhere]">@{username} · Product Management Portfolio</p>

          {user.isFellow && (
            <p className="mt-2 text-[1.0625rem] font-semibold text-surface">Product Management Fellow at Prodily</p>
          )}

          {lead && (
            <p className="mx-auto mt-5 max-w-[34em] text-[1.0625rem] leading-[1.55] text-sky-ink text-pretty [overflow-wrap:anywhere] md:text-[1.1875rem]">{lead}</p>
          )}

          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {capstonesCount > 0 && (
              <li className={PILL}>
                {capstonesCount} capstone{capstonesCount === 1 ? '' : 's'} published
              </li>
            )}
            {hasFullCertificate && <li className={PILL}>Every lesson finished</li>}
            <li className={PILL}>Level {levelInfo.level}</li>
            <li className={PILL}>{totalXp.toLocaleString()} total XP</li>
            <li className={PILL}>{currentStreak} day streak</li>
          </ul>

          {/* On a white tray, so the shared buttons keep their own look on the sky. */}
          <div className="mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-[1rem] bg-surface p-2 text-left text-foreground [&_a]:min-h-11 [&_a]:min-w-11 [&_button]:min-h-11 [&_button]:min-w-11">
            <ShareButton username={username} name={name} />
            {(isSafeLinkedIn || isSafeGitHub || isSafeWebsite) && (
            <div className="flex justify-center gap-2 max-sm:basis-full">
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
            )}
          </div>
        </div>
      </SkyFrame>
    </header>
  )
}
