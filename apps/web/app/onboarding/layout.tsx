import type { Metadata, Viewport } from 'next'
import { SITE_FONTS } from '@/app/site-fonts'

export const viewport: Viewport = { themeColor: 'white' }

export const metadata: Metadata = {
  title: 'Onboarding',
  robots: {
    index: false,
    follow: true,
  },
}

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  // Website look: onboarding sits outside the (auth) layout.
  return <div className={SITE_FONTS}>{children}</div>
}
