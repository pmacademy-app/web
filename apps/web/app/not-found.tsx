import Link from 'next/link'
import type { Metadata } from 'next'

import { SITE_FONTS_LAZY } from '@/app/site-fonts-lazy'
import { BrandMarkProdily } from '@/components/brand/BrandLogo'
import { SkyFrame } from '@/components/marketing/site/page-parts'
import { BUTTON_GLASS, BUTTON_WHITE, PAGE_TITLE, SECTION_LEAD } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page is not in the curriculum.',
  robots: {
    index: false,
    follow: true,
  },
}

export default function NotFound() {
  return (
    <main className={cn(SITE_FONTS_LAZY, 'bg-background py-2 md:py-4')}>
      <SkyFrame className="flex min-h-[calc(100dvh-1rem)] flex-col items-center px-5 pb-16 pt-4 text-center md:min-h-[calc(100dvh-2rem)]">
        <Link href="/" aria-label="Prodily home" className="rounded-[1.125rem] bg-surface px-[1.375rem] py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
          <BrandMarkProdily size="sm" />
        </Link>
        <div className="pt-24 md:pt-28">
          <h1 className={cn(PAGE_TITLE, 'mx-auto max-w-[12em] text-surface')}>This page is not in the curriculum</h1>
          <p className={cn(SECTION_LEAD, 'mx-auto mt-[1.375rem] text-sky-ink')}>The link may be outdated, or the page may have moved.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/curriculum" className={BUTTON_WHITE}>
              View curriculum
            </Link>
            <Link href="/" className={BUTTON_GLASS}>
              Go to homepage
            </Link>
          </div>
        </div>
      </SkyFrame>
    </main>
  )
}
