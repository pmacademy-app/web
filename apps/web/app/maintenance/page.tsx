import { SITE_FONTS } from '@/app/site-fonts'
import { BrandMarkProdily } from '@/components/brand/BrandLogo'
import { SkyFrame } from '@/components/marketing/site/page-parts'
import { PAGE_TITLE, SECTION_LEAD } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Under Maintenance | Prodily' },
  description: 'Prodily is currently undergoing scheduled maintenance. We will be back shortly.',
  robots: { index: false, follow: false },
}

export default function MaintenancePage() {
  return (
    <main className={cn(SITE_FONTS, 'bg-background py-2 md:py-4')}>
      <SkyFrame className="flex min-h-[calc(100dvh-1rem)] flex-col items-center px-5 pb-16 pt-4 text-center md:min-h-[calc(100dvh-2rem)]">
        <div className="rounded-[1.125rem] bg-surface px-[1.375rem] py-3">
          <BrandMarkProdily size="sm" />
        </div>
        <div className="pt-24 md:pt-28">
          <h1 className={cn(PAGE_TITLE, 'mx-auto max-w-[12em] text-surface')}>We&apos;ll be right back</h1>
          <p className={cn(SECTION_LEAD, 'mx-auto mt-[1.375rem] text-sky-ink')}>Prodily is undergoing scheduled maintenance. Please check back shortly.</p>
        </div>
      </SkyFrame>
    </main>
  )
}
