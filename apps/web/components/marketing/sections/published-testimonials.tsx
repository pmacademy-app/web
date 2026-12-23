import { BOX, BOX_WRAP, CELL, CELL_GRID, EYEBROW, SCROLL_OFFSET, SECTION_GAP, SECTION_TITLE } from '@/components/marketing/styles'
import { TestimonialsService } from '@/lib/feedback/published-testimonials'
import { cn } from '@/lib/utils'

/**
 * Published learner testimonials (Phase 0.C).
 *
 * ## The rule this component exists to enforce
 *
 * `docs/IMPLEMENTATION_PLAN.md` §Phase 0.C sets a binding claims policy: no invented
 * testimonials, statistics or outcomes. Prodily does have a real source: testimonials
 * a learner submitted and an admin approved and published, served by
 * `TestimonialsService.getPublishedTestimonials()`, and the homepage was not using it.
 *
 * So this renders real rows or nothing at all. The `MINIMUM_TO_RENDER` threshold is the
 * important part: one or two approved quotes on a landing page reads as "we found
 * someone who liked it", which is weaker than showing no social proof and letting the
 * sample lessons carry the argument. Below the threshold the section returns `null` and
 * the page closes up around it.
 *
 * ## Why this does not regress LCP
 *
 * The service wraps its query in `unstable_cache`, the homepage is `revalidate = 3600`,
 * and this section renders well below the fold. It also returns `[]` when Supabase env
 * vars are absent, so a preview build with no database renders the page without it
 * rather than failing.
 */

/**
 * Below this, no section. Three is the point at which a set of quotes reads as a
 * pattern rather than an anecdote.
 */
const MINIMUM_TO_RENDER = 3

/** More than this and the section becomes a wall; the page is meant to stay short. */
const MAXIMUM_TO_RENDER = 6

export async function PublishedTestimonialsSection() {
  const testimonials = await TestimonialsService.getPublishedTestimonials()

  if (!testimonials || testimonials.length < MINIMUM_TO_RENDER) return null

  const shown = testimonials.slice(0, MAXIMUM_TO_RENDER)

  return (
    <section
      id="testimonials"
      data-home-section="testimonials"
      aria-labelledby="testimonials-heading"
      className={cn(SECTION_GAP, SCROLL_OFFSET)}
    >
      <div className={BOX_WRAP}>
        <div className={BOX}>
          <div className="p-6 sm:p-8 lg:p-12">
            <p className={EYEBROW}>Reviews</p>
            <h2 id="testimonials-heading" className={cn(SECTION_TITLE, 'mt-3')}>
              What people say after using it
            </h2>
          </div>
          <div className={CELL_GRID}>
            {shown.map((testimonial) => (
              <figure key={testimonial.id} className={cn(CELL, 'flex flex-col justify-between gap-8')}>
                <blockquote className="font-display text-[1.125rem] font-semibold leading-normal tracking-[-0.015em] text-foreground text-pretty">
                  {testimonial.content}
                </blockquote>
                <figcaption className="text-[0.9375rem] text-ink-muted">
                  <span className="block font-bold text-foreground">{testimonial.authorName}</span>
                  {testimonial.role}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
