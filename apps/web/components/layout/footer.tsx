import Image from 'next/image'
import Link from 'next/link'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { FOOTER_LINK_GROUPS } from '@/config/navigation'
import { BRAND } from '@/lib/brand'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { CookiePreferencesButton } from '@/components/legal/CookiePreferencesButton'
import { HideOnHome } from '@/components/layout/hide-on-home'
import { PRODUCT_HUNT_BADGE_PATH, PRODUCT_HUNT_LAUNCH_URL } from '@/lib/launch/product-hunt-launch'
import { GRIEVANCE_CONTACT, LEGAL_OPERATOR, operatorAddressLabel, operatorDescription } from '@/lib/legal/legal-config'

const LINK =
  'rounded-sm underline decoration-foreground/30 underline-offset-4 transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

const HEADING = 'text-[0.78125rem] font-bold uppercase tracking-[0.08em] text-ink-muted'

/**
 * Website footer: one bordered box with the links, then the name at full width.
 *
 * Stays a server component; each group link is a small TrackedLink island that fires
 * footer_link_click with its group and label.
 */
export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer aria-label="Site footer" className="overflow-hidden pt-11 sm:pt-16">
      <div className="mx-auto max-w-[1336px] px-2 sm:px-3">
        <div className="rounded-[1.375rem] border border-border bg-surface p-6 sm:rounded-3xl sm:p-10 lg:p-14">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 xl:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
            <div className="col-span-2 md:col-span-4 xl:col-span-1">
              <BrandLogo variant="mark-prodily" size="sm" />
              <p className="mt-4 max-w-[34ch] text-[0.9375rem] leading-relaxed text-ink-muted">
                A structured path to learn product management, build product work, and create proof of your skills.
              </p>
              <h3 className={`${HEADING} mt-7`}>Follow Prodily</h3>
              <SocialLinks className="mt-3" />
            </div>

            {FOOTER_LINK_GROUPS.map((group) => (
              <div key={group.heading}>
                <h3 className={HEADING}>{group.heading}</h3>
                <ul className="mt-3">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <TrackedLink
                        href={link.href}
                        event="footer_link_click"
                        args={{ group: group.heading, label: link.label }}
                        {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="inline-flex min-h-10 items-center rounded-sm text-[0.9375rem] font-medium text-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        {link.label}
                      </TrackedLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-6 border-t border-border pt-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[62ch] space-y-1 text-body-sm leading-relaxed text-ink-muted">
              <p>
                © {currentYear} {BRAND.fullName}. Built by{' '}
                <Link href="https://adityagangwani.me/hire" target="_blank" rel="noopener noreferrer" className={LINK}>
                  Aditya Gangwani
                </Link>{' '}
                to make serious product management education more accessible.
              </p>
              <p>Free core curriculum. No paywalled lessons.</p>
              <CookiePreferencesButton className="-ml-3 text-body-sm text-ink-muted hover:text-foreground" />
            </div>
            <a
              href={PRODUCT_HUNT_LAUNCH_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block shrink-0 self-start rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:self-auto"
            >
              <Image
                src={PRODUCT_HUNT_BADGE_PATH}
                alt="Find Prodily on Product Hunt (opens in a new tab)"
                width={250}
                height={54}
                unoptimized
              />
            </a>
          </div>

          {/* Operator identity and grievance contact, from lib/legal/legal-config.ts, so the
              site never presents the brand name as a registered company. Until real operator
              details are supplied, the honest default is what visitors see. Left off the
              homepage at the owner's request: a link to /privacy takes its place there. */}
          <div className="mt-6 border-t border-border pt-5 text-body-sm leading-relaxed text-ink-muted">
            <HideOnHome
              fallback={
                <Link href="/privacy#grievance" className={LINK}>
                  Operator and grievance contact
                </Link>
              }
            >
              <div className="max-w-[90ch] space-y-1">
                <p>
                  {operatorDescription(BRAND.fullName)}
                  {LEGAL_OPERATOR.registrationId ? ` Registration: ${LEGAL_OPERATOR.registrationId}.` : ''}
                  {LEGAL_OPERATOR.address ? ` ${operatorAddressLabel()}: ${LEGAL_OPERATOR.address}.` : ''}
                </p>
                <p>
                  {GRIEVANCE_CONTACT.officerName
                    ? `${GRIEVANCE_CONTACT.officerTitle ?? 'Grievance Officer'}: ${GRIEVANCE_CONTACT.officerName}, `
                    : 'Grievances and privacy requests: '}
                  <a href={`mailto:${GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}`} className={LINK}>
                    {GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}
                  </a>
                  {'. '}
                  Acknowledged within {GRIEVANCE_CONTACT.acknowledgementDays} days, resolved within{' '}
                  {GRIEVANCE_CONTACT.resolutionDays} days. See the{' '}
                  <Link href="/privacy#grievance" className={LINK}>
                    grievance process
                  </Link>
                  .
                </p>
              </div>
            </HideOnHome>
          </div>
        </div>
      </div>

      {/* The name at full width, cropped by the end of the page. Decorative. */}
      <p
        aria-hidden="true"
        className="-mb-[0.2em] mt-4 select-none text-center font-display text-[27.5vw] font-extrabold leading-[0.95] tracking-[-0.06em] text-foreground/[0.06] sm:mt-6"
      >
        {BRAND.company}
      </p>
    </footer>
  )
}
