import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { getDedupedVerifiedCertificate } from '@/lib/certificates/certificates-db'
import { generateCredentialJsonLd } from '@/lib/certificates/certificates'
import { CertificateCard } from '@/components/certificates/CertificateCard'
import { CertificateActions } from '@/components/certificates/CertificateActions'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'
import { SITE_FONTS } from '@/app/site-fonts'
import { BUTTON_PRIMARY, BUTTON_SECONDARY, SPLIT_TITLE } from '@/components/marketing/styles'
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

const SKIP_LINK =
  'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2'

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
export const viewport: Viewport = { themeColor: 'white' }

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
      <div className={cn(SITE_FONTS, 'bg-site min-h-[100dvh] pt-[var(--launch-banner-h,0px)] text-foreground')}>
        <a href="#main-content" className={SKIP_LINK}>
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex min-h-[100dvh] flex-col px-2 pb-10 pt-28 outline-none md:px-4 md:pt-36">
          <div className="m-auto w-full max-w-md rounded-[1.25rem] bg-surface-muted px-6 py-12 text-center md:rounded-[1.625rem] md:px-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-surface text-destructive">
              <AlertCircle aria-hidden="true" className="size-7" />
            </span>
            <h1 className="mt-5 font-display text-[1.75rem] font-bold leading-tight tracking-[-0.035em] text-foreground">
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
        <Footer />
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
    <div className={cn(SITE_FONTS, 'bg-site min-h-[100dvh] pt-[var(--launch-banner-h,0px)] text-foreground')}>
      {/* Schema.org Credential JSON-LD (real credentials only) */}
      {copy.isShareableCredential && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(credentialJsonLd) }}
        />
      )}

      <a href="#main-content" className={cn(SKIP_LINK, 'no-print')}>
        Skip to main content
      </a>
      <Navbar />

      {/* No positioned or clipping ancestors above the certificate: print lifts it out of the page. */}
      <main id="main-content" tabIndex={-1} className="outline-none">
        <div className="px-2 pt-2 md:px-4 md:pt-4">
          <div className="bg-sky-close rounded-[1.375rem] px-2 pb-7 pt-[6.25rem] md:rounded-[1.875rem] md:px-6 md:pb-[5.5rem] md:pt-[9.5rem]">
            <div className="mx-auto max-w-[61.25rem] space-y-3">
              {copy.isTest && (
                <div role="alert" className="no-print rounded-[1rem] border border-accent bg-surface p-4 text-foreground">
                  <p className="flex items-center gap-2 text-[1rem] font-bold">
                    <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                    {TEST_CERTIFICATE_LABEL}
                  </p>
                  <p className="mt-1 text-[0.9375rem] leading-snug">{TEST_CERTIFICATE_EXPLANATION}</p>
                  <p className="mt-2 font-mono text-[0.8125rem] font-bold [overflow-wrap:anywhere]">Code: {cert.certificateCode}</p>
                </div>
              )}
              {/* Official Printable Certificate Layout */}
              <CertificateCard certificate={cert} />
            </div>
          </div>
        </div>

        {/* Credential summary. Print shows only the certificate card, which carries its own test marking. */}
        <section
          aria-labelledby="credential-summary"
          className="no-print mx-auto grid max-w-[75rem] gap-9 px-5 py-14 md:px-10 md:py-24 lg:grid-cols-2 lg:gap-[6.5rem]"
        >
          <div className="min-w-0">
            {!copy.isTest && (
              <p className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-[0.625rem] bg-primary-soft px-3 text-[0.9375rem] font-semibold text-primary">
                <Check aria-hidden="true" className="size-4" />
                Official Prodily Credential Verified
              </p>
            )}
            <h2 id="credential-summary" className={SPLIT_TITLE}>
              {copy.isTest ? 'Credential Summary' : 'A certificate anyone can check'}
            </h2>
            {!copy.isTest && (
              <>
                <p className="mt-4 max-w-[26em] text-[1.1875rem] leading-[1.55] text-ink-muted text-pretty">
                  Every certificate has its own public page. Send the link, and the reader sees who earned it and when.
                </p>
                <p className="mt-4 text-[0.9375rem] text-ink-muted">
                  Immutable proof of completion. Issued on {issuedOn}.{' '}
                  <span className="font-mono font-semibold text-foreground [overflow-wrap:anywhere]">Code: {cert.certificateCode}</span>
                </p>
              </>
            )}
            <p className="mt-4 max-w-[34em] text-[1rem] leading-relaxed text-ink-muted text-pretty">
              {isModuleCert ? MODULE_CERTIFICATE_REQUIREMENT_STATEMENT : CERTIFICATE_REQUIREMENT_STATEMENT}
            </p>
          </div>

          <div className="min-w-0">
            <dl className="divide-y divide-border border-y border-border">
              {rows.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-5 py-[1.0625rem]">
                  <dt className="text-[1rem] text-ink-muted">{label}</dt>
                  <dd className="min-w-0 text-right text-[1rem] font-semibold text-foreground [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>

            {!isModuleCert && <p className="mt-5 text-[0.9375rem] font-semibold text-primary">Every lesson finished</p>}

            {/* Action Bar (Print, Share, Download PDF, Copy Link, Add to LinkedIn).
                Not offered for a test certificate: it must not be shared as a credential. */}
            {copy.isShareableCredential && (
              <div className="mt-6">
                <CertificateActions
                  verificationUrl={cert.verificationUrl}
                  portfolioUrl={cert.portfolioUrl}
                  certificateCode={cert.certificateCode}
                  careerTitle={cert.levelInfo.title}
                  type={cert.type}
                  issuedAt={cert.issuedAt}
                />
              </div>
            )}
            {!copy.isShareableCredential && cert.portfolioUrl && (
              <Link href={cert.portfolioUrl} target="_blank" rel="noopener noreferrer" className={cn(BUTTON_SECONDARY, 'mt-3')}>
                View Full Portfolio
              </Link>
            )}
          </div>
        </section>

        <p className="no-print px-5 pb-12 text-center text-[0.9375rem] text-ink-muted">{copy.footerLine}</p>
      </main>

      <div className="no-print">
        <Footer />
      </div>
    </div>
  )
}
