import type { Metadata } from 'next'
import Link from 'next/link'
import { getDedupedVerifiedCertificate } from '@/lib/certificates/certificates-db'
import { generateCredentialJsonLd } from '@/lib/certificates/certificates'
import { CertificateCard } from '@/components/certificates/CertificateCard'
import { CertificateActions } from '@/components/certificates/CertificateActions'
import { PortfolioTopBar } from '@/components/portfolio/PortfolioHero'
import { SITE_FONTS } from '@/app/site-fonts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, SECTION_TITLE } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { AlertCircle, ArrowLeft, Check } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { safeJsonLd } from '@/lib/seo/safe-json-ld'
import {
  CERTIFICATE_REQUIREMENT_STATEMENT,
  MODULE_CERTIFICATE_REQUIREMENT_STATEMENT,
  TEST_CERTIFICATE_EXPLANATION,
  TEST_CERTIFICATE_LABEL,
  getVerifyPageCopy,
} from '@/lib/certificates/presentation'

interface PageProps {
  params: Promise<{ certificateId: string }>
}

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL || BRAND.siteUrl

/**
 * Issued certificates are effectively immutable, so this page is cached rather than
 * rendered per request.
 *
 * Evidence, not assumption: the `certificates` table has no revocation, status or
 * validity column, its columns are career_title, certificate_code, id, issued_at,
 * learner_name, lessons_completed, level, module_slug, modules_completed, total_xp,
 * type and user_id, and no migration adds one. Nothing in the app updates a
 * certificate after issuance: the admin dev test-certificate generator only inserts
 * its own `TEST-` rows. There is consequently no revocation to propagate.
 *
 * A `TEST-` row resolves here like any other, so the page words it as a test
 * certificate (see `getVerifyPageCopy`) rather than as a verified credential.
 *
 * The one genuinely live part is the display join: `verifyCertificate()` resolves the
 * holder's current `name`, `username` and `avatar_url`. An hour bounds how long a
 * renamed holder shows their previous name, cosmetic, and nothing about the
 * verification verdict depends on it.
 *
 * Nothing private is embedded: the payload is the certificate plus public profile
 * display fields, the page reads no cookies or headers, and it performs no mutation
 * and no view counting.
 */
export const revalidate = 3600

/**
 * `revalidate` alone does not cache a dynamic segment, the first build of this
 * change still reported the route as dynamic with no revalidate value, because Next
 * has no params to prerender and so never establishes a cache entry. Declaring an
 * empty `generateStaticParams` with `dynamicParams` is the documented way to say
 * "prerender none at build, generate and then cache each one on first request".
 * Certificate IDs are unbounded and mostly never visited, so prerendering any of them
 * at build time would be waste.
 */
export const dynamicParams = true
export async function generateStaticParams(): Promise<Array<{ certificateId: string }>> {
  return []
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { certificateId } = await params
  const cert = await getDedupedVerifiedCertificate(certificateId, SITE_ORIGIN)

  if (!cert) {
    return {
      title: 'Invalid Certificate Verification',
      description: `The requested ${BRAND.fullName} certificate code could not be verified.`,
      robots: { index: false, follow: false },
    }
  }

  const copy = getVerifyPageCopy({
    certificateCode: cert.certificateCode,
    learnerName: cert.learnerName,
    careerTitle: cert.levelInfo.title,
    lessonsCompleted: cert.lessonsCompleted,
  })
  const metaTitle = copy.metaTitle
  const metaDesc = copy.metaDescription

  // A test certificate is never indexed, canonicalised or previewed as a credential.
  if (!copy.indexable) {
    return {
      title: metaTitle,
      description: metaDesc,
      robots: { index: false, follow: false },
      openGraph: { type: 'website', title: metaTitle, description: metaDesc },
      twitter: { card: 'summary', title: metaTitle, description: metaDesc },
    }
  }

  return {
    title: metaTitle,
    description: metaDesc,
    alternates: {
      canonical: cert.verificationUrl,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: 'article',
      title: metaTitle,
      description: metaDesc,
      url: cert.verificationUrl,
    },
    twitter: {
      card: 'summary_large_image',
      title: metaTitle,
      description: metaDesc,
    },
  }
}

export default async function CertificateVerificationPage({ params }: PageProps) {
  const { certificateId } = await params
  const cert = await getDedupedVerifiedCertificate(certificateId, SITE_ORIGIN)

  if (!cert) {
    return (
      <div className={cn(SITE_FONTS, 'bg-site min-h-[100dvh] text-foreground')}>
        <main id="main-content" className="flex min-h-[100dvh] flex-col px-2 pb-10 sm:px-3">
          <PortfolioTopBar className="static px-0 pt-2 sm:px-0" actionLabel="Start learning free" />
          <div className="m-auto w-full max-w-md rounded-[1.375rem] border border-border bg-surface p-8 text-center sm:rounded-3xl sm:p-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle aria-hidden="true" className="size-7" />
            </span>
            <h1 className="mt-5 font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground">
              Certificate Code Unverified
            </h1>
            <p className="mt-3 text-[1rem] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
              The certificate identifier <strong className="font-mono text-foreground">{certificateId}</strong> was not found in the official {BRAND.company} verification registry.
            </p>
            <Link href="/" className={cn(BUTTON_PRIMARY, 'mt-7')}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Return to {BRAND.fullName}
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const copy = getVerifyPageCopy({
    certificateCode: cert.certificateCode,
    learnerName: cert.learnerName,
    careerTitle: cert.levelInfo.title,
    lessonsCompleted: cert.lessonsCompleted,
  })

  const credentialJsonLd = generateCredentialJsonLd({
    certificateCode: cert.certificateCode,
    learnerName: cert.learnerName,
    careerTitle: cert.levelInfo.title,
    issuedAt: cert.issuedAt,
    verificationUrl: cert.verificationUrl,
    portfolioUrl: cert.portfolioUrl,
    siteOrigin: SITE_ORIGIN,
  })

  const issuedOn = new Date(cert.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  const isModuleCert = cert.type === 'module_completion' || cert.type === 'module'
  const rows: ReadonlyArray<readonly [string, string]> = [
    ['Credential Holder', cert.learnerName],
    ...(cert.username ? [['Username', `@${cert.username}`] as const] : []),
    ['Lessons Completed', `${cert.lessonsCompleted} / 90`],
    ['Modules Completed', `${cert.modulesCompleted} / 9`],
    ['XP Earned', `${cert.totalXp.toLocaleString()} XP`],
    ['Level', cert.levelInfo.title],
  ]

  return (
    <div className={cn(SITE_FONTS, 'bg-site min-h-[100dvh] text-foreground')}>
      {/* Schema.org Credential JSON-LD (real credentials only) */}
      {copy.isShareableCredential && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(credentialJsonLd) }}
        />
      )}

      {/* No positioned or clipping ancestors above the certificate: print lifts it out of the page. */}
      <main id="main-content" className="mx-auto max-w-[1224px] px-2 pb-12 sm:px-3">
        <div className="no-print">
          <PortfolioTopBar className="static mx-0 max-w-none px-0 pt-2 sm:px-0" actionLabel="Start learning free" />
        </div>

        <div className="grid gap-3 pt-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
          {/* Credential summary. Print shows only the certificate card, which carries its own test marking. */}
          <section aria-labelledby="credential-summary" className="no-print rounded-[1.375rem] border border-border bg-surface p-6 sm:rounded-3xl sm:p-8">
            {copy.isTest ? (
              <div role="alert" className="rounded-[1rem] border border-accent/50 bg-accent/15 p-4 text-foreground">
                <p className="flex items-center gap-2 text-[1rem] font-bold">
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                  {TEST_CERTIFICATE_LABEL}
                </p>
                <p className="mt-1 text-[0.9375rem] leading-snug">{TEST_CERTIFICATE_EXPLANATION}</p>
                <p className="mt-2 font-mono text-[0.8125rem] font-bold">Code: {cert.certificateCode}</p>
              </div>
            ) : (
              <>
                <p className="inline-flex min-h-9 items-center gap-2 rounded-[0.625rem] bg-primary/10 px-3 text-[0.9375rem] font-semibold text-primary">
                  <Check aria-hidden="true" className="size-4" />
                  Official Prodily Credential Verified
                </p>
                <p className="mt-3 text-[0.9375rem] text-ink-muted">
                  Immutable proof of completion. Issued on {issuedOn}. <span className="font-mono font-semibold text-foreground">Code: {cert.certificateCode}</span>
                </p>
              </>
            )}

            <h2 id="credential-summary" className={cn(SECTION_TITLE, 'mt-5')}>
              Credential Summary
            </h2>
            <p className="mt-3 text-[1rem] leading-relaxed text-ink-muted text-pretty">
              {isModuleCert ? MODULE_CERTIFICATE_REQUIREMENT_STATEMENT : CERTIFICATE_REQUIREMENT_STATEMENT}
            </p>

            <dl className="mt-6 divide-y divide-border border-y border-border">
              {rows.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-6 py-3.5">
                  <dt className="text-[1rem] text-ink-muted">{label}</dt>
                  <dd className="min-w-0 text-right text-[1rem] font-semibold text-foreground [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>

            {!isModuleCert && <p className="mt-5 text-[0.9375rem] font-semibold text-primary">Every lesson finished</p>}
            {cert.portfolioUrl && (
              <Link href={cert.portfolioUrl} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_SECONDARY, 'mt-3')}>
                View Full Portfolio
              </Link>
            )}
          </section>

          <div className="space-y-3">
            {/* Official Printable Certificate Layout */}
            <CertificateCard certificate={cert} />

            {/* Action Bar (Print, Share, Download PDF, Copy Link, Add to LinkedIn).
                Not offered for a test certificate: it must not be shared as a credential. */}
            {copy.isShareableCredential && (
              <CertificateActions
                verificationUrl={cert.verificationUrl}
                portfolioUrl={cert.portfolioUrl}
                certificateCode={cert.certificateCode}
                careerTitle={cert.levelInfo.title}
                type={cert.type}
                issuedAt={cert.issuedAt}
              />
            )}
          </div>
        </div>

        <p className="no-print px-2 pt-8 text-center text-[0.9375rem] text-ink-muted">{copy.footerLine}</p>
      </main>
    </div>
  )
}
