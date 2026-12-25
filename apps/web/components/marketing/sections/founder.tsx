import Image from 'next/image'

import { CONTAINER, LINK_TEXT, SECTION_LEAD, SECTION_TITLE } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

/** Who made Prodily and why it is free (server component). The founder's own account. */
export function FounderSection() {
  return (
    <section
      aria-labelledby="founder-heading"
      data-home-section="founder"
      className={cn(
        CONTAINER,
        'grid items-center gap-9 pt-24 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-[clamp(2.5rem,7vw,6rem)] md:pt-[clamp(6rem,11vw,10rem)]',
      )}
    >
      <Image
        src="/marketing/site/aditya-gangwani.webp"
        alt="Aditya Gangwani"
        width={880}
        height={1100}
        sizes="(min-width: 48rem) 26rem, 100vw"
        className="h-auto w-full rounded-[1.375rem] object-cover max-md:aspect-square max-md:object-top md:rounded-[1.875rem]"
      />
      <div className="min-w-0">
        <h2 id="founder-heading" className={SECTION_TITLE}>
          Why I built Prodily
        </h2>
        <div className={cn(SECTION_LEAD, 'mt-6 space-y-4 text-ink-body')}>
          <p>Free product management content has no order, and bootcamps cost too much. So I built one path, from your first lesson to work you can show.</p>
          <p>I built the 90 lessons and the site, and I keep improving both with what learners tell me.</p>
          <p>It is free because you should be able to find out whether product is right for you before you pay anyone.</p>
        </div>
        <p className="mt-7 font-display text-[1.25rem] font-bold tracking-[-0.02em]">Aditya Gangwani</p>
        <p className="text-ink-muted">Associate Product Manager and founder of Prodily</p>
        <a href="https://adityagangwani.me" target="_blank" rel="noopener noreferrer" className={cn(LINK_TEXT, 'mt-1 inline-flex min-h-11 items-center')}>
          adityagangwani.me
        </a>
      </div>
    </section>
  )
}
