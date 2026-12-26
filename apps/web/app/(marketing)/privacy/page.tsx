import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { ArrowRight } from 'lucide-react'
import { SectionNav } from '@/components/marketing/site/section-nav'
import { PageHead } from '@/components/marketing/site/page-parts'
import { ARROW_NUDGE, CONTAINER, LINK_QUIET, SECTION_END } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import { GRIEVANCE_CONTACT, LEGAL_OPERATOR, operatorAddressLabel, operatorDescription } from '@/lib/legal/legal-config'
import { PRIVACY_REVISION_LABEL, PRIVACY_VERSION } from '@/lib/legal/consent'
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
    <div>
      <PageHead
        title="Privacy Policy"
        lead={
          <>
          Last updated: {PRIVACY_REVISION_LABEL} • Version {PRIVACY_VERSION} • {BRAND.fullName}
          </>
        }
      />

      <div className={cn(CONTAINER, SECTION_END, 'grid pt-9 lg:grid-cols-[17.5rem_minmax(0,45rem)] lg:gap-[5.5rem] lg:pt-[4.5rem]')}>
          <nav aria-label="Contents" className="self-start max-lg:hidden lg:sticky lg:top-[calc(var(--launch-banner-h,0px)+1.5rem)]">
            <SectionNav items={CONTENTS} />
          </nav>

          <div className="min-w-0">
            <div className="space-y-11 text-[1.0625rem] leading-relaxed text-ink-body">

        <div className="space-y-2 rounded-[1.125rem] bg-surface-muted p-7 text-foreground">
          <p className="font-bold text-[1rem]">
            Core Privacy Principle
          </p>
          <p className="text-[1rem] leading-relaxed">
            {BRAND.fullName} is designed around learner data ownership and privacy. We do not sell, rent, or trade your personal data. Your learning progress, spaced-repetition (SRS) records, quiz answers, and private reflection notes belong strictly to you.
          </p>
        </div>

        {/* 1. Controller */}
        <section id="section-1" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            1. Data Controller & Scope
          </h2>
          <p>
            This Privacy Policy applies to the web application, APIs, and educational services operated under {BRAND.fullName} (&quot;the Service&quot;, &quot;we&quot;, &quot;us&quot;, &quot;our&quot;). It explains what information we collect when you access our platform ({BRAND.siteUrl}), how that data is stored and used, and the rights you have regarding your information.
          </p>
          <div className="p-3 rounded-xl bg-surface-muted space-y-1 text-[1rem]">
            <p className="font-bold text-foreground">Who controls your data</p>
            <p>
              {operatorDescription(BRAND.fullName)}
              {LEGAL_OPERATOR.registrationId ? ` Registration number: ${LEGAL_OPERATOR.registrationId}.` : ''}
              {LEGAL_OPERATOR.address ? ` ${operatorAddressLabel()}: ${LEGAL_OPERATOR.address}.` : ''}
            </p>
          </div>
          <p className="text-[1rem]">
            Accounts are created only by individuals who confirm at signup that they accept these documents and are of the minimum age stated in the{' '}
            <Link href="/terms" className="font-semibold text-primary hover:underline">Terms of Service</Link>. The acceptance is recorded with a timestamp and the version of the documents shown.
          </p>
        </section>

        {/* 2. Information We Collect */}
        <section id="section-2" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            2. Information We Collect
          </h2>
          <p>
            To deliver an interactive, gamified 90-lesson Product Management learning experience, we process specific categories of data based on your platform interactions:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[1rem]">
            <li>
              <strong className="text-foreground">Authentication Credentials:</strong> When registering, we store your email address and authentication identity securely.
            </li>
            <li>
              <strong className="text-foreground">Sign in with Google (optional):</strong> If you choose Continue with Google, Google shares your email address, your name, and your profile picture (avatar) with us so we can create and sign in to your account. We do not receive your Google password, and we do not access your contacts, Gmail, Drive, or any other Google data. Before the account can be used you confirm our Terms and the minimum age requirement, and you can delete the account at any time.
            </li>
            <li>
              <strong className="text-foreground">Learner Profile:</strong> Your optional display name, handle (username), avatar image, bio, target role, target company, career stage, and professional links (LinkedIn, GitHub, Twitter). Your portfolio is <strong className="text-foreground">public by default</strong>. It gets a public address once you choose a username, and you can make it private in Settings. A separate setting controls whether you are listed on our public learners page and homepage with your name, photo, level, badge count and finished lesson count. It is off for new accounts. It started switched on for learners who already had a public portfolio when the page launched, unless they had left the leaderboard. You can switch it off in Settings at any time.
            </li>
            <li>
              <strong className="text-foreground">Learning Activity & Progress:</strong> Completed lesson records, quiz attempt scores, total XP earned (recorded via an immutable progress ledger), active streaks, spaced-repetition (SRS) flashcard schedules, and private self-reflection notes.
            </li>
            <li>
              <strong className="text-foreground">Study Time & Flashcard Answers:</strong> We record the minutes you spend on each lesson, how far you read it, and whether you remembered each flashcard you reviewed. We keep these records for 90 days, then keep only totals without names.
            </li>
            <li>
              <strong className="text-foreground">Page View Counts:</strong> We count how often each public page is opened each day and which kind of site the visit came from. The count uses no cookies and holds nothing about who visited.
            </li>
            <li>
              <strong className="text-foreground">Click Counts:</strong> We count clicks on buttons and links as daily totals per page, with the name of the button or where the link goes. The count uses no cookies and holds nothing about who clicked.
            </li>
            <li>
              <strong className="text-foreground">Quick Tour:</strong> We save whether you opened, skipped or finished the quick tour, at which step and when.
            </li>
            <li>
              <strong className="text-foreground">Links in Our Emails:</strong> Links in our emails carry an ID. When one is opened in a browser, we can see whether the person the email was sent to opened the link, signed in and studied afterwards. We add no tracking pixel of our own and we do not use open counts. The services that deliver our email may record opens and clicks on their side. We keep these visit records for 90 days, then keep only totals without names.
            </li>
            <li>
              <strong className="text-foreground">Capstones & Certificates:</strong> Draft and submitted module capstone projects, earned achievement badges, and issued completion certificates. Each certificate has its own code (PMA-YEAR-XXXXXXXX). Verification works by looking that certificate code up against our certificate registry: there is no cryptographic hash or signature embedded in a certificate, and the code itself is the identifier.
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
        <section id="section-3" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            3. How We Use Your Information
          </h2>
          <p>We process your data strictly to operate and improve the educational service:</p>
          <ul className="list-disc pl-5 space-y-2 text-[1rem]">
            <li>Persisting your lesson progress, streak counters, and Skill Radar competency analytics across devices.</li>
            <li>Scheduling spaced-repetition (SRS) review queues for active flashcards.</li>
            <li>Issuing verifiable digital completion certificates and rendering optional public portfolios (`/p/[username]`).</li>
            <li>Sending essential transactional emails (account verification, password resets, level-up milestones, and weekly recaps) via Resend and Brevo.</li>
            <li>Seeing which emails bring learners back to study, so we can send better ones.</li>
            <li>Maintaining platform security, rate limiting, and preventing automated abuse.</li>
          </ul>
        </section>

        {/* 4. Security & RLS */}
        <section id="section-4" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            4. Data Security & Row Level Security (RLS)
          </h2>
          <p>
            These controls protect your data:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[1rem]">
            <li>
              <strong className="text-foreground">Row Level Security (RLS):</strong> Database rules decide who can read and change each row. Other learners cannot read your private progress, notes and settings. Anything you mark public can be seen by others.
            </li>
            <li>
              <strong className="text-foreground">Secure Cookie Transport:</strong> Authentication session tokens are stored in HTTP-only cookies (`SameSite=Lax`, sent only over HTTPS), so scripts on the page cannot read them.
            </li>
            <li>
              <strong className="text-foreground">Zero Client Secret Leaks:</strong> Administrative service keys are restricted strictly to server-side API routes and are never bundled into client browser JavaScript.
            </li>
          </ul>
        </section>

        {/* 5. Subprocessors & Analytics */}
        <section id="section-5" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            5. Third-Party Service Subprocessors
          </h2>
          <p>We work with a minimal set of trusted cloud infrastructure providers:</p>
          <div className="grid grid-cols-1 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Supabase Inc. (Database & Auth Infrastructure)</span>
              <p className="text-[1rem]">Stores user profiles and application state, and handles authentication sessions.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Vercel Inc. (Hosting and Speed Insights)</span>
              <p className="text-[1rem]">Hosts and serves the website. Vercel Speed Insights measures page speed without cookies and without identifying you; it records no names, emails or learning data.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Google LLC (Optional Sign-In)</span>
              <p className="text-[1rem]">Only used if you choose Continue with Google. Google confirms your identity and shares your email address, name, and avatar with us. Its handling of your Google account is governed by Google&apos;s own privacy policy.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Resend Inc. (Transactional Email Delivery)</span>
              <p className="text-[1rem]">Processes recipient email addresses strictly for delivering system notifications and transactional emails. We honor direct unsubscribe preferences on non-critical categories.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Brevo (Email Delivery)</span>
              <p className="text-[1rem]">Processes your email address to send system and account emails.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Cloudflare Turnstile (Bot Check)</span>
              <p className="text-[1rem]">A check at sign up that you are a person and not a bot.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted space-y-1">
              <span className="font-bold text-[1rem] text-foreground">Google Analytics 4 (Aggregate Usage Metrics)</span>
              <p className="text-[1rem]">Measures anonymous navigation flows (`curriculum_view`, `hero_cta_click`). GA4 is configured with default IP anonymization and collects <strong className="text-foreground">zero PII</strong> (no emails, names, quiz responses, or reflection text). GA4 and Google Tag Manager are <strong className="text-foreground">not loaded at all</strong> unless you accept optional cookies, see §6.</p>
            </div>
          </div>
        </section>

        {/* 6. Cookies */}
        <section id="cookies" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            6. Cookies & Local Storage
          </h2>

          <p className="text-[1rem] font-bold text-foreground">Strictly necessary, always on</p>
          <ul className="list-disc pl-5 space-y-1 text-[1rem]">
            <li><strong className="text-foreground">Authentication session cookies</strong> (`sb-access-token`, `sb-refresh-token`): HTTP-only cookies required to keep you signed in. Without them the Service cannot function, so they are not subject to consent.</li>
            <li><strong className="text-foreground">Signed-in hint cookie</strong> (`prodily_signed_in`): Holds only the value `1` while you are signed in, for up to 30 days, so public pages can show the right button without asking our server. It contains no account details and is removed when you sign out.</li>
            <li><strong className="text-foreground">Sign-in transfer cookie</strong> (`prodily_handoff_` and a random value): Kept for one minute when your session moves from prodily.app to dashboard.prodily.app, so the transfer works only in your own browser.</li>
            <li><strong className="text-foreground">Cookie preference cookie</strong> (`prodily_cookie_consent`): Records the choice you make in the cookie banner, for 180 days, so we do not ask again.</li>
            <li><strong className="text-foreground">Local storage preferences:</strong> Unfinished onboarding answers, a backup of the capstone you are writing, whether the sidebar is open, and which banners and messages you have already seen or closed. Stored in your browser only and never sent to us.</li>
          </ul>

          <p className="text-[1rem] font-bold text-foreground pt-2">Optional, set only after you accept</p>
          <p className="text-[1rem]">
            None of the following is loaded or set until you choose &quot;Accept optional&quot; in the cookie banner. If you reject, the scripts are never injected and the cookies are never written. You can change your choice at any time using the <strong className="text-foreground">Cookie preferences</strong> control in the site footer.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[1rem]">
            {OPTIONAL_COOKIE_DISCLOSURES.map((cookie) => (
              <li key={cookie.name}>
                <strong className="text-foreground">{cookie.name}:</strong> {cookie.purpose} Duration: {cookie.duration}.
              </li>
            ))}
          </ul>
        </section>

        {/* 7. Permanent Account Deletion */}
        <section id="section-7" className="scroll-mt-28 space-y-4">
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            7. Permanent Account Deletion & Rights
          </h2>
          <p>
            You retain full right to access, export, or permanently delete your account data at any time:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[1rem]">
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
          <h2 className="font-display text-[clamp(1.5rem,2.1vw,1.8125rem)] font-bold leading-tight tracking-[-0.035em] text-foreground">
            8. Grievance & Privacy Contact
          </h2>
          <p>
            Questions about this Privacy Policy, requests to access, correct or delete your data, and complaints about how your data has been handled all go to the contact below. We acknowledge every request within {GRIEVANCE_CONTACT.acknowledgementDays} days of receipt and aim to resolve it within {GRIEVANCE_CONTACT.resolutionDays} days.
          </p>
          <div className="p-4 rounded-xl bg-surface-muted space-y-2">
            <div>
              <p className="text-[1rem] font-bold text-foreground">
                {GRIEVANCE_CONTACT.officerTitle ?? 'Grievance & Privacy Contact'}
              </p>
              {GRIEVANCE_CONTACT.officerName ? (
                <p className="text-[1rem] text-ink-muted">{GRIEVANCE_CONTACT.officerName}</p>
              ) : (
                <p className="text-[1rem] text-ink-muted">
                  A named grievance officer has not yet been designated. Until one is, requests are handled directly by the Platform operator at the address below.
                </p>
              )}
              {LEGAL_OPERATOR.address && (
                <p className="text-[1rem] text-ink-muted">{LEGAL_OPERATOR.address}</p>
              )}
            </div>
            <a
              href={`mailto:${GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}`}
              className="inline-flex min-h-11 items-center rounded-xl border border-primary/20 bg-primary/10 px-4 text-[1rem] font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}
            </a>
          </div>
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
  )
}
