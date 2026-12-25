import Image from 'next/image'
import Link from 'next/link'
import { ArrowUp, ArrowUpRight, BookOpen, Bug, Check, Coffee, House, LayoutGrid, Pencil, type LucideIcon } from 'lucide-react'
import { TrackedLink } from '@/components/marketing/tracked-link'
import { FOOTER_LINK_GROUPS, FOOTER_LINK_ROWS } from '@/config/navigation'
import { BRAND } from '@/lib/brand'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { CookiePreferencesButton } from '@/components/legal/CookiePreferencesButton'
import { HideOnHome } from '@/components/layout/hide-on-home'
import { PRODUCT_HUNT_LAUNCH_URL } from '@/lib/launch/product-hunt-launch'
import { GRIEVANCE_CONTACT, LEGAL_OPERATOR, operatorAddressLabel, operatorDescription } from '@/lib/legal/legal-config'
import { cn } from '@/lib/utils'

const FOCUS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'
const QUIET = cn(FOCUS, 'transition-colors duration-200 hover:text-primary')
const INLINE = cn(QUIET, 'underline underline-offset-4')
const CHIP =
  'inline-flex min-h-14 items-center gap-3 rounded-2xl bg-surface py-2 pl-3.5 pr-[1.125rem] text-foreground shadow-[0_0_0_1px_var(--color-border),0_2px_6px_color-mix(in_srgb,var(--color-foreground)_6%,transparent)]'
const CHIP_LINK = cn(CHIP, FOCUS, 'rounded-2xl transition-[box-shadow,scale] duration-200 ease-out-quint hover:shadow-[0_0_0_1px_var(--color-border-strong)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100')

/** Small line icon and its colour for each footer column. */
const COLUMN_ICONS: Record<string, [LucideIcon, string]> = {
  Product: [LayoutGrid, 'text-info'],
  Practice: [Pencil, 'text-ai'],
  Resources: [BookOpen, 'text-primary'],
  Company: [House, 'text-warning'],
}

function external(href: string) {
  // Links into the app are absolute too, but stay in the same tab.
  return /producthunt|buymeacoffee/.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}
}

function FooterLink({ group, link, className }: { group: string; link: { label: string; href: string }; className?: string }) {
  return (
    <TrackedLink
      href={link.href}
      event="footer_link_click"
      args={{ group, label: link.label }}
      {...external(link.href)}
      className={cn('inline-flex min-h-11 items-center', QUIET, className)}
    >
      {link.label}
    </TrackedLink>
  )
}

function ChipFace({ mark, tone, title, note }: { mark: React.ReactNode; tone: string; title: string; note?: string }) {
  return (
    <>
      <span aria-hidden="true" className={cn('grid size-6 shrink-0 place-items-center rounded-full', tone)}>
        {mark}
      </span>
      <span className="leading-snug">
        <span className="block text-[0.90625rem] font-semibold">{title}</span>
        {note ? <span className="block text-[0.78125rem] text-ink-muted">{note}</span> : null}
      </span>
    </>
  )
}

/**
 * Website footer: brand and four link columns with the framework and blog rows in one
 * card, then chips, the legal row, the operator statement and a large quiet wordmark.
 *
 * Stays a server component; each link is a small TrackedLink island that fires
 * footer_link_click with its group and label. Links come from config/navigation.ts.
 */
export function Footer() {
  const currentYear = new Date().getFullYear()
  const columns = FOOTER_LINK_GROUPS.filter((group) => group.heading !== 'Legal')
  const legal = FOOTER_LINK_GROUPS.find((group) => group.heading === 'Legal')

  return (
    <footer aria-label="Site footer" className="bg-footer-grid relative overflow-hidden px-2 pt-8 md:px-6 md:pt-14">
      <div className="mx-auto max-w-[1240px]">
        <div className="overflow-hidden rounded-[1.375rem] bg-surface shadow-[0_0_0_1px_var(--color-border),0_2px_6px_color-mix(in_srgb,var(--color-foreground)_5%,transparent)] md:rounded-[1.75rem]">
          <div className="grid grid-cols-2 gap-x-5 gap-y-[2.125rem] px-[1.375rem] pb-8 pt-[1.875rem] md:grid-cols-4 md:px-12 md:pb-14 md:pt-12 lg:grid-cols-[minmax(0,1.75fr)_repeat(4,minmax(0,1fr))] lg:gap-x-10">
            <div className="col-span-2 md:col-span-4 lg:col-span-1">
              <Link href="/" aria-label={`${BRAND.fullName} home`} className={cn('inline-flex min-h-11 items-center', FOCUS)}>
                <Image
                  src={BRAND.assets.logoMarkSvg}
                  alt=""
                  width={BRAND.assets.logoMarkDimensions.width}
                  height={BRAND.assets.logoMarkDimensions.height}
                  className="h-11 w-auto"
                />
              </Link>
              <p className="mb-[1.375rem] mt-[1.125rem] max-w-[15em] text-[0.96875rem] leading-[1.55] text-ink-muted">
                Learn product. Build the work. Show the proof.
              </p>
              <p className="mb-2.5 text-[0.9375rem] font-medium">Follow Prodily</p>
              <SocialLinks named className="flex-wrap" />
            </div>

            {columns.map((group) => {
              const [Icon, tone] = COLUMN_ICONS[group.heading]
              return (
                <nav key={group.heading} aria-label={group.heading} className="min-w-0">
                  <h2 className="mb-2.5 flex items-center gap-2 text-[0.78125rem] font-medium uppercase tracking-[0.09em] text-ink-muted">
                    <Icon size={15} aria-hidden="true" className={tone} />
                    {group.heading}
                  </h2>
                  <ul>
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <FooterLink group={group.heading} link={link} className="text-[0.96875rem] text-ink-body" />
                      </li>
                    ))}
                  </ul>
                </nav>
              )
            })}
          </div>

          <div className="grid gap-5 border-t border-border bg-surface-muted/50 p-[1.375rem] text-[0.90625rem] text-ink-muted md:gap-3 md:px-12 md:py-[1.625rem]">
            {FOOTER_LINK_ROWS.map((row) => (
              <div key={row.heading} className="grid gap-1 md:grid-cols-[12.5rem_minmax(0,1fr)] md:items-center md:gap-5">
                <p>{row.heading}</p>
                <ul className="flex flex-wrap items-center">
                  {row.links.map((link) => (
                    <li key={link.href} className="max-lg:mr-5 lg:after:mx-2.5 lg:after:text-border-strong lg:after:content-['·']">
                      <FooterLink group={row.heading} link={link} />
                    </li>
                  ))}
                  <li>
                    <FooterLink group={row.heading} link={row.all} className="font-medium text-foreground" />
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 md:mt-[1.625rem]">
          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
            <p className={cn(CHIP, 'pr-11')}>
              <ChipFace mark={<Check size={13} strokeWidth={3} />} tone="bg-primary text-surface" title="Free, permanently" />
            </p>
            <TrackedLink
              href="/contact"
              event="footer_link_click"
              args={{ group: 'Company', label: 'Found a bug or issue?' }}
              className={cn('inline-flex min-h-11 items-center gap-2 px-2 text-[0.96875rem] text-ink-muted', QUIET)}
            >
              <Bug size={17} aria-hidden="true" />
              Found a bug or issue?
            </TrackedLink>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto [&>*]:w-full md:[&>*]:w-auto">
            <a href={PRODUCT_HUNT_LAUNCH_URL} target="_blank" rel="noopener noreferrer" className={CHIP_LINK}>
              <ChipFace
                mark={<ArrowUpRight size={14} strokeWidth={2.5} />}
                tone="bg-warning text-surface"
                title="Product Hunt"
                note="Find us on Product Hunt"
              />
            </a>
            <p className={CHIP}>
              <ChipFace
                mark={<Check size={13} strokeWidth={3} />}
                tone="bg-primary text-surface"
                title="Public certificates"
                note="Anyone can check one"
              />
            </p>
            <a href={BRAND.social.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={CHIP_LINK}>
              <ChipFace
                mark={<Coffee size={13} />}
                tone="bg-accent text-accent-foreground"
                title="Buy Me a Coffee"
                note="Support the mission"
              />
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 px-2 text-[0.9375rem] text-ink-muted md:mt-[1.875rem] md:px-0">
          <div className="flex flex-wrap items-center gap-x-[1.625rem]">
            <span className="inline-flex min-h-11 items-center">
              © {currentYear} {BRAND.fullName}
            </span>
            {legal?.links.slice(0, 2).map((link) => (
              <FooterLink key={link.href} group={legal.heading} link={link} />
            ))}
            <CookiePreferencesButton className="h-auto min-h-11 p-0 text-[0.9375rem] font-normal text-ink-muted hover:text-primary hover:no-underline" />
            {legal?.links.slice(2).map((link) => (
              <FooterLink key={link.href} group={legal.heading} link={link} />
            ))}
          </div>
          <a href="#top" className={cn(CHIP_LINK, 'min-h-12 gap-2.5 text-[0.9375rem]')}>
            <ArrowUp size={16} aria-hidden="true" />
            Back to top
          </a>
        </div>

        {/* Operator identity and grievance contact, from lib/legal/legal-config.ts, so the
            site never presents the brand name as a registered company. Until real operator
            details are supplied, the honest default is what visitors see. Left off the
            homepage at the owner's request: a link to /privacy takes its place there. */}
        <div className="mt-5 px-2 text-body-sm leading-relaxed text-ink-muted md:px-0">
          <HideOnHome
            fallback={
              <Link href="/privacy#grievance" className={cn('inline-flex min-h-11 items-center', INLINE)}>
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
                <a href={`mailto:${GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}`} className={INLINE}>
                  {GRIEVANCE_CONTACT.email ?? BRAND.supportEmail}
                </a>
                {'. '}
                Acknowledged within {GRIEVANCE_CONTACT.acknowledgementDays} days, resolved within{' '}
                {GRIEVANCE_CONTACT.resolutionDays} days. See the{' '}
                <Link href="/privacy#grievance" className={INLINE}>
                  grievance process
                </Link>
                .
              </p>
              <p>
                Built by{' '}
                <Link href="https://adityagangwani.me/hire" target="_blank" rel="noopener noreferrer" className={INLINE}>
                  Aditya Gangwani
                </Link>{' '}
                to make serious product management education more accessible.
              </p>
            </div>
          </HideOnHome>
        </div>
      </div>

      {/* The name at full width, cropped by the end of the page. Decorative. */}
      <p
        aria-hidden="true"
        className="mt-11 h-[19vw] select-none overflow-hidden whitespace-nowrap text-center font-wordmark text-[24vw] font-extrabold leading-[0.82] tracking-[-0.055em] text-border md:mt-[clamp(2.75rem,5vw,4.75rem)] md:h-[clamp(4.75rem,14.5vw,14.75rem)] md:text-[clamp(6.25rem,22vw,22.5rem)]"
      >
        <span className="mr-[0.08em] inline-block h-[0.86em] w-[0.73em] bg-current align-[-0.08em] [mask:url(/brand/logo-mark.svg)_center/contain_no-repeat]" />
        {BRAND.company}
      </p>
    </footer>
  )
}
