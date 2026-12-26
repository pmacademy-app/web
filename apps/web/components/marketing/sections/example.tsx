import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { ExampleFunnel } from '@/components/marketing/sections/hero-panes'
import { BOX_WRAP, LINK_TEXT, SCROLL_OFFSET, SECTION_LEAD, SECTION_TITLE, SHEET } from '@/components/marketing/styles'
import { EXAMPLE_BRIEF, HOME_CAPSTONES } from '@/config/marketing'
import { cn } from '@/lib/utils'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-border pt-6 md:mt-10 md:pt-8">
      <h4 className="mb-2.5 font-display text-[1.25rem] font-bold tracking-[-0.02em]">{title}</h4>
      <div className="space-y-4 text-[1.0625rem] leading-relaxed text-ink-body">{children}</div>
    </section>
  )
}

/** One first capstone, shortened: the problem, then the rest on request (server component). Text in config/marketing.ts. */
export function ExampleSection() {
  const [problem, segment, job, metrics] = HOME_CAPSTONES[0].sections

  return (
    <section
      id="example"
      aria-labelledby="example-heading"
      data-home-section="example"
      className={cn(BOX_WRAP, SCROLL_OFFSET, 'pt-14 md:pt-[clamp(6rem,11vw,10rem)]')}
    >
      <div className="bg-sky-tall rounded-[1.375rem] px-3.5 pb-8 pt-10 md:rounded-[1.875rem] md:px-10 md:pb-24 md:pt-24">
        <div className="mx-auto max-w-[46rem] px-2 text-center">
          <h2 id="example-heading" className={cn(SECTION_TITLE, 'text-surface')}>
            This is what you write first
          </h2>
          <p className={cn(SECTION_LEAD, 'mx-auto mt-4 text-sky-ink')}>
            A shortened example of the module 1 capstone. Yours takes about 2 to 3 hours to write.
          </p>
        </div>

        <article aria-label="Example opportunity brief" className={cn(SHEET, 'mx-auto mt-7 max-w-[46rem] px-5 py-8 md:mt-14 md:px-14 md:py-14')}>
          <p className="text-[0.875rem] text-ink-muted">{HOME_CAPSTONES[0].deliverableType}, a bill splitting app</p>
          <h3 className="mt-2 font-display text-[clamp(1.75rem,3.4vw,2.625rem)] font-bold leading-[1.1] tracking-[-0.035em] text-balance">
            {EXAMPLE_BRIEF.title}
          </h3>

          <Part title={problem}>
            <p>{EXAMPLE_BRIEF.problem}</p>
            <div className="py-3 text-foreground">
              <ExampleFunnel />
            </div>
          </Part>
          <details className="group mt-6">
            <summary className={cn(LINK_TEXT, 'inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden')}>
              <span className="group-open:hidden">Read the rest</span>
              <span className="hidden group-open:inline">Show less</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform duration-200 ease-out-quint group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-body">{EXAMPLE_BRIEF.problemMore}</p>
            <Part title={segment}>
              <p>{EXAMPLE_BRIEF.segment}</p>
            </Part>
            <Part title={job}>
              <p>{EXAMPLE_BRIEF.job}</p>
            </Part>
            <Part title={metrics}>
              <dl className="space-y-4">
                {EXAMPLE_BRIEF.metrics.map(([term, detail]) => (
                  <div key={term} className="grid gap-0.5 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-4">
                    <dt className="font-semibold text-foreground">{term}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
              </dl>
            </Part>
          </details>
        </article>
      </div>
    </section>
  )
}
