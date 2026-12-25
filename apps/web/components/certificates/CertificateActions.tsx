'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Printer, Copy, Check, Share2, ExternalLink } from 'lucide-react'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_SMALL, LINK_QUIET } from '@/components/marketing/styles'
import { Button } from '@/components/ui/button'
import { buildLinkedInCertificationUrl } from '@/lib/certificates/linkedin-url'
import { cn } from '@/lib/utils'

interface CertificateActionsProps {
  verificationUrl: string
  portfolioUrl: string
  certificateCode: string
  careerTitle?: string
  type?: string
  issuedAt?: string | Date
}

function LinkedInIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.25V10.9H6.46M7.86 6.78a1.64 1.64 0 1 0 0 3.28 1.64 1.64 0 0 0 0-3.28z" />
    </svg>
  )
}

export function CertificateActions({
  verificationUrl,
  portfolioUrl,
  certificateCode,
  careerTitle,
  type = 'full_curriculum',
  issuedAt,
}: CertificateActionsProps) {
  const [copied, setCopied] = useState<boolean>(false)

  const linkedInUrl = buildLinkedInCertificationUrl({
    certificateCode,
    careerTitle,
    type,
    issuedAt,
    verificationUrl,
  })

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(verificationUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      console.warn('Clipboard copy failed.')
    }
  }

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && 'share' in navigator && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Prodily Certificate ${certificateCode}`,
          text: `Verify my official Product Management Completion Credential on Prodily!`,
          url: verificationUrl,
        })
        return
      } catch {
        // Fallback
      }
    }
    handleCopyLink()
  }

  const hasNativeShare = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] border border-border bg-surface p-4">
      {/* Left: Print & LinkedIn Add-to-Profile */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <Button
          type="button"
          onClick={handlePrint}
          className={cn(BUTTON_PRIMARY, BUTTON_SMALL)}
        >
          <Printer className="w-4 h-4" />
          <span>Print / Download PDF</span>
        </Button>

        {/* Add to LinkedIn Profile Button */}
        <a
          href={linkedInUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(BUTTON_SECONDARY, BUTTON_SMALL)}
          title="Add this official certificate directly to your LinkedIn profile"
        >
          <LinkedInIcon className="w-4 h-4" />
          <span>Add to LinkedIn Profile</span>
        </a>
      </div>

      {/* Right: Share, Copy Link & View Portfolio */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button
          type="button"
          variant="outline"
          onClick={handleShare}
          className={cn(BUTTON_SECONDARY, BUTTON_SMALL)}
        >
          <Share2 className="w-3.5 h-3.5 text-primary" />
          <span>{hasNativeShare ? 'Share Certificate' : 'Share'}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={handleCopyLink}
          className={cn(BUTTON_SMALL, 'gap-1.5 font-semibold text-ink-muted hover:text-foreground')}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-success" />
              <span className="text-success font-bold">Link Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Link</span>
            </>
          )}
        </Button>

        {portfolioUrl && (
          <Link
            href={portfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(LINK_QUIET, 'text-[0.9375rem]')}
          >
            <span>View Public Portfolio</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  )
}
