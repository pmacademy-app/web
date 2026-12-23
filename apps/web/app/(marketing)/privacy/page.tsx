import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, BOX, BOX_WRAP, CARD, EYEBROW, LINK_QUIET } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { GRIEVANCE_CONTACT, LEGAL_OPERATOR, operatorAddressLabel, operatorDescription } from '@/lib/legal/legal-config'
import { LEGAL_DOCS_REVISION_LABEL, PRIVACY_VERSION } from '@/lib/legal/consent'
import { OPTIONAL_COOKIE_DISCLOSURES } from '@/lib/legal/cookie-consent'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Comprehensive Privacy Policy for Prodily detailing Supabase RLS security, learner data collection, analytics practices, and account deletion rights.',
  alternates: {
    canonical: `${siteUrl}/privacy`,
  },
  openGraph: {
    title: 'Privacy Policy | Prodily',
    description: 'Prodily privacy policy, data protection, and learner rights.',
    url: `${siteUrl}/privacy`,
    type: 'website',
    images: [{ url: BRAND.assets.ogImage, width: BRAND.assets.ogImageDimensions.width, height: BRAND.assets.ogImageDimensions.height, alt: 'Prodily' }],
  },
  twitter: { card: 'summary_large_image', title: 'Privacy Policy | Prodily', images: [BRAND.assets.ogImage] },
}

const CONTENTS = [
  { id: 'section-1', label: '1. Data Controller & Scope' },
  { id: 'section-2', label: '2. Information We Collect' },
  { id: 'section-3', label: '3. How We Use Your Information' },
  { id: 'section-4', label: '4. Data Security & Row Level Security (RLS)' },
  { id: 'section-5', label: '5. Third-Party Service Subprocessors' },
  { id: 'cookies', label: '6. Cookies & Local Storage' },
  { id: 'section-7', label: '7. Permanent Account Deletion & Rights' },
  { id: 'grievance', label: '8. Grievance & Privacy Contact' },
] as const

export default function PrivacyPage() {
  return (
    <div className="pb-16 sm:pb-24">
      <PageHeader skill="technical" eyebrow="Data protection and privacy" title="Privacy Policy">
        <p className="text-[1rem] text-foreground/80">
          Last updated: {LEGAL_DOCS_REVISION_LABEL} • Version {PRIVACY_VERSION} • {BRAND.fullName}
        </p>
      </PageHeader>

      <div className={cn(BOX_WRAP, 'mt-2 sm:mt-3')}>
        <div className="grid gap-3 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
          <nav aria-label="Contents" className={cn(CARD, 'p-3 max-lg:hidden lg:sticky lg:top-[calc(var(--launch-banner-h,0px)+6rem)]')}>
            <p className={cn(EYEBROW, 'px-3 pb-1 pt-2')}>Contents</p>
            <ol>
              {CONTENTS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="flex min-h-11 items-center rounded-xl px-3 text-[0.9375rem] font-semibold leading-snug text-foreground/80 transition-colors duration-200 hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={cn(BOX, 'p-6 sm:p-10 lg:p-14')}>
            <div className="space-y-10 text-[0.9375rem] leading-relaxed text-ink-muted sm:text-[1rem]">

        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-foreground space-y-2">
          <p className="font-bold text-[1rem]">
            Core Privacy Principle
          </p>
          <p className="text-[0.875rem] text-ink-muted leading-relaxed">
            {BRAND.fullName} is designed around learner data ownership and privacy. We do not sell, rent, or trade your personal data. Your learning progress, spaced-repetition (SRS) records, quiz answers, and private reflection notes belong strictly to you.
          </p>
        </div>

        {/* 1. Controller */}
        <section id="section-1" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            1. Data Controller & Scope
          </h2>
          <p>
            This Privacy Policy applies to the web application, APIs, and educational services operated under {BRAND.fullName} (&quot;the Service&quot;, &quot;we&quot;, &quot;us&quot;, &quot;our&quot;). It explains what information we collect when you access our platform ({BRAND.siteUrl}), how that data is stored and used, and the rights you have regarding your information.
          </p>
          <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1 text-[0.875rem]">
            <p className="font-bold text-foreground">Who controls your data</p>
            <p>
              {operatorDescription(BRAND.fullName)}
              {LEGAL_OPERATOR.registrationId ? ` Registration number: ${LEGAL_OPERATOR.registrationId}.` : ''}
              {LEGAL_OPERATOR.address ? ` ${operatorAddressLabel()}: ${LEGAL_OPERATOR.address}.` : ''}
            </p>
          </div>
          <p className="text-[0.875rem]">
            Accounts are created only by individuals who confirm at signup that they accept these documents and are of the minimum age stated in the{' '}
            <Link href="/terms" className="font-semibold text-primary hover:underline">Terms of Service</Link>. The acceptance is recorded with a timestamp and the version of the documents shown.
          </p>
        </section>

        {/* 2. Information We Collect */}
        <section id="section-2" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            2. Information We Collect
          </h2>
          <p>
            To deliver an interactive, gamified 90-lesson Product Management learning experience, we process specific categories of data based on your platform interactions:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[0.875rem]">
            <li>
              <strong className="text-foreground">Authentication Credentials:</strong> When registering, we store your email address and authentication identity securely.
            </li>
            <li>
              <strong className="text-foreground">Sign in with Google (optional):</strong> If you choose Continue with Google, Google shares your email address, your name, and your profile picture (avatar) with us so we can create and sign in to your account. We do not receive your Google password, and we do not access your contacts, Gmail, Drive, or any other Google data. Before the account can be used you confirm our Terms and the minimum age requirement, and you can delete the account at any time.
            </li>
            <li>
              <strong className="text-foreground">Learner Profile:</strong> Your optional display name, handle (username), avatar image, bio, target role, target company, career stage, and professional links (LinkedIn, GitHub, Twitter). Profiles are <strong className="text-foreground">private by default</strong> unless you explicitly enable public portfolio sharing.
            </li>
            <li>
              <strong className="text-foreground">Learning Activity & Progress:</strong> Completed lesson records, quiz attempt scores, total XP earned (recorded via an immutable progress ledger), active streaks, spaced-repetition (SRS) flashcard schedules, lesson bookmarks, and private self-reflection notes.
            </li>
            <li>
              <strong className="text-foreground">Capstones & Certificates:</strong> Draft and submitted module capstone projects, earned achievement badges, and issued completion certificates. Each certificate is identified by a unique, randomly generated certificate code (`PMA-2026-XXXXXX`). Verification works by looking that code up against our certificate registry: there is no cryptographic hash or signature embedded in a certificate, and the code itself is the identifier.
            </li>
            <li>
              <strong className="text-foreground">Signup Source:</strong> When you sign up we record where you came from, using the campaign tags in the link you followed (for example the source and medium), and, only if you choose to answer, how you heard about Prodily. We use this only to see which channels work. No cookie is used for this, it is stored with your account, and it is deleted when your account is deleted.
            </li>
            <li>
              <strong className="text-foreground">Support & Feedback:</strong> Messages and ratings submitted through our feedback tools or direct support communications.
            </li>
          </ul>
        </section>

        {/* 3. How We Use Data */}
        <section id="section-3" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            3. How We Use Your Information
          </h2>
          <p>We process your data strictly to operate and improve the educational service:</p>
          <ul className="list-disc pl-5 space-y-2 text-[0.875rem]">
            <li>Persisting your lesson progress, streak counters, and Skill Radar competency analytics across devices.</li>
            <li>Scheduling spaced-repetition (SRS) review queues for active flashcards.</li>
            <li>Issuing verifiable digital completion certificates and rendering optional public portfolios (`/p/[username]`).</li>
            <li>Sending essential transactional emails (account verification, password resets, level-up milestones, and weekly recaps) via Resend.</li>
            <li>Maintaining platform security, rate limiting, and preventing automated abuse.</li>
          </ul>
        </section>

        {/* 4. Security & RLS */}
        <section id="section-4" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            4. Data Security & Row Level Security (RLS)
          </h2>
          <p>
            We implement industry-standard technical controls to ensure your data remains confidential and secure:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[0.875rem]">
            <li>
              <strong className="text-foreground">Row Level Security (RLS):</strong> 100% of user-owned database tables in Supabase enforce strict RLS policies. Your learning progress, reflection notes, and settings can only be accessed by your authenticated session.
            </li>
            <li>
              <strong className="text-foreground">Secure Cookie Transport:</strong> Authentication session tokens are stored in HTTP-only, encrypted cookies (`SameSite=Lax`, `Secure` in production) to prevent client-side XSS extraction.
            </li>
            <li>
              <strong className="text-foreground">Zero Client Secret Leaks:</strong> Administrative service keys are restricted strictly to server-side API routes and are never bundled into client browser JavaScript.
            </li>
          </ul>
        </section>

        {/* 5. Subprocessors & Analytics */}
        <section id="section-5" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            5. Third-Party Service Subprocessors
          </h2>
          <p>We work with a minimal set of trusted cloud infrastructure providers:</p>
          <div className="grid grid-cols-1 gap-3 pt-1">
            <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1">
              <span className="font-bold text-[0.875rem] text-foreground">Supabase Inc. (Database & Auth Infrastructure)</span>
              <p className="text-[0.875rem]">Stores encrypted user profiles, application state, and handles authentication sessions.</p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1">
              <span className="font-bold text-[0.875rem] text-foreground">Vercel Inc. (Hosting, Web Analytics and Speed Insights)</span>
              <p className="text-[0.875rem]">Hosts and serves the website. Vercel Web Analytics and Speed Insights measure page views and page speed without cookies and without identifying you; they record no names, emails or learning data.</p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1">
              <span className="font-bold text-[0.875rem] text-foreground">Google LLC (Optional Sign-In)</span>
              <p className="text-[0.875rem]">Only used if you choose Continue with Google. Google confirms your identity and shares your email address, name, and avatar with us. Its handling of your Google account is governed by Google&apos;s own privacy policy.</p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1">
              <span className="font-bold text-[0.875rem] text-foreground">Resend Inc. (Transactional Email Delivery)</span>
              <p className="text-[0.875rem]">Processes recipient email addresses strictly for delivering system notifications and transactional emails. We honor direct unsubscribe preferences on non-critical categories.</p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-surface-muted space-y-1">
              <span className="font-bold text-[0.875rem] text-foreground">Google Analytics 4 (Aggregate Usage Metrics)</span>
              <p className="text-[0.875rem]">Measures anonymous navigation flows (`curriculum_view`, `hero_cta_click`). GA4 is configured with default IP anonymization and collects <strong className="text-foreground">zero PII</strong> (no emails, names, quiz responses, or reflection text). GA4 and Google Tag Manager are <strong className="text-foreground">not loaded at all</strong> unless you accept optional cookies, see §6.</p>
            </div>
          </div>
        </section>

        {/* 6. Cookies */}
        <section id="cookies" className="space-y-3 scroll-mt-28">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            6. Cookies & Local Storage
          </h2>

          <p className="text-[0.875rem] font-bold text-foreground">Strictly necessary, always on</p>
          <ul className="list-disc pl-5 space-y-1 text-[0.875rem]">
            <li><strong className="text-foreground">Authentication session cookies</strong> (`sb-access-token`, `sb-refresh-token`): HTTP-only cookies required to keep you signed in. Without them the Service cannot function, so they are not subject to consent.</li>
            <li><strong className="text-foreground">Signed-in hint cookie</strong> (`prodily_signed_in`): Holds only the value `1` while you are signed in, for up to 30 days, so public pages can show the right button without asking our server. It contains no account details and is removed when you sign out.</li>
            <li><strong className="text-foreground">Cookie preference cookie</strong> (`prodily_cookie_consent`): Records the choice you make in the cookie banner, for 180 days, so we do not ask again.</li>
            <li><strong className="text-foreground">Local storage preferences:</strong> UI theme selection (`dark`, `light`, `system`), active tab state, and a client-side curriculum search index cache. Stored in your browser only and never sent to us.</li>
          </ul>

          <p className="text-[0.875rem] font-bold text-foreground pt-2">Optional, set only after you accept</p>
          <p className="text-[0.875rem]">
            None of the following is loaded or set until you choose &quot;Accept optional&quot; in the cookie banner. If you reject, the scripts are never injected and the cookies are never written. You can change your choice at any time using the <strong className="text-foreground">Cookie preferences</strong> control in the site footer.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[0.875rem]">
            {OPTIONAL_COOKIE_DISCLOSURES.map((cookie) => (
              <li key={cookie.name}>
                <strong className="text-foreground">{cookie.name}:</strong> {cookie.purpose} Duration: {cookie.duration}.
              </li>
            ))}
          </ul>
        </section>

        {/* 7. Permanent Account Deletion */}
        <section id="section-7" className="scroll-mt-28 space-y-3">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            7. Permanent Account Deletion & Rights
          </h2>
          <p>
            You retain full right to access, export, or permanently delete your account data at any time:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[0.875rem]">
            <li>
              <strong className="text-foreground">Self-Service Permanent Deletion:</strong> Navigating to <strong className="text-foreground">Settings → Danger Zone → Delete Account</strong> triggers a hard cascading deletion. This permanently purges your user profile, progress rows, XP events, capstone drafts, SRS flashcards, reflection notes, and deletes your identity from Supabase Auth.
            </li>
            <li>
              <strong className="text-foreground">Data Export & Rectification:</strong> You may update your profile details at any time via Settings or contact support to request a copy of your personal data.
            </li>
          </ul>
        </section>

        {/* 8. Grievance & Privacy Contact */}
        <section id="grievance" className="space-y-3 pt-4 border-t border-border scroll-mt-28">
          <h2 className="font-display text-[1.5rem] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            8. Grievance & Privacy Contact
          </h2>
          <p>
            Questions about this Privacy Policy, requests to access, correct or delete your data, and complaints about how your data has been handled all go to the contact below. We acknowledge every request within {GRIEVANCE_CONTACT.acknowledgementDays} days of receipt and aim to resolve it within {GRIEVANCE_CONTACT.resolutionDays} days.
          </p>
          <div className="p-4 rounded-xl border border-border bg-surface-muted space-y-2">
            <div>
              <p className="text-[0.875rem] font-bold text-foreground">
                {GRIEVANCE_CONTACT.officerTitle ?? 'Grievance & Privacy Contact'}
              </p>
              {GRIEVANCE_CONTACT.officerName ? (
                <p className="text-[0.875rem] text-ink-muted">{GRIEVANCE_CONTACT.officerName}</p>
              ) : (
                <p className="text-[0.875rem] text-ink-muted">
                  A named grievance officer has not yet been designated. Until one is, requests are handled directly by the Platform operator at the address below.
                </p>
              )}
              {LEGAL_OPERATOR.address && (
                <p className="text-[0.875rem] text-ink-muted">{LEGAL_OPERATOR.address}</p>
              )}
            </div>
            <a
              href={`mailto:${GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}`}
              className="inline-flex min-h-11 items-center rounded-xl border border-primary/20 bg-primary/10 px-4 text-[0.875rem] font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}
            </a>
          </div>
          <p className="text-[0.8125rem] text-ink-muted leading-relaxed">
            This Privacy Policy reflects a September 2026 internal legal and privacy audit and is pending review by qualified counsel before the Platform&apos;s final public launch. It is the operator&apos;s current, good-faith description of how the Service handles data, not legal advice.
          </p>
        </section>
      
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 border-t border-border pt-4">
              <Link href="/" className={LINK_QUIET}>
                Back to Homepage
              </Link>
              <Link href="/terms" className={LINK_QUIET}>
                View Terms of Service
                <ArrowRight size={16} aria-hidden="true" className={ARROW_NUDGE} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
