/**
 * Shared class recipes for the public website.
 *
 * Plain strings, not components, so server sections can use them without crossing a
 * client boundary. Anything that varies per call site (spacing, alignment) stays there.
 *
 * ## The system
 *
 * - The page is warm paper with a quiet dot grid (`bg-site`, set by the layouts).
 * - Content sits in white bordered boxes (BOX) with a hairline cell grid inside
 *   (CELL_GRID / CELL). Boxes are separated by space, never by background bands.
 * - Colour comes from the nine modules: set `--skill` on an element and use `bg-tint`,
 *   `bg-tint-strong` and `text-tint` (app/globals.css). The chrome itself stays ink.
 * - Clay renders carry the character: landscapes at full width, module models only as
 *   small rounded thumbnails.
 * - Headings are Wix Madefor Display, body is Wix Madefor Text (app/site-fonts.ts).
 * - Motion is transform and opacity only, and off under prefers-reduced-motion.
 *
 * `faq`, `frameworks` and `reviews` import BUTTON_PRIMARY and BUTTON_SECONDARY, so those
 * names and their roles must stay stable.
 */

/** Horizontal container for page copy. */
export const CONTAINER = 'mx-auto w-full max-w-[1200px] px-5 lg:px-6'

/** Horizontal container for a BOX: narrower gutters, because the box has its own padding. */
export const BOX_WRAP = 'mx-auto w-full max-w-[1224px] px-2 sm:px-3'

/** Space above each homepage section and each block on an inner page. */
export const SECTION_GAP = 'pt-11 sm:pt-[4.5rem]'

/** Offset for in-page links, so a heading never lands under the fixed header. */
export const SCROLL_OFFSET = 'scroll-mt-20 lg:scroll-mt-24'

/** White bordered box that holds a section. */
export const BOX = 'overflow-hidden rounded-[1.375rem] border border-border bg-surface sm:rounded-3xl'

/** Header row of a BOX: label and heading left, one optional action right. */
export const BOX_HEAD = 'flex flex-wrap items-end justify-between gap-x-14 gap-y-4 p-6 sm:p-8 lg:p-12'

/** Hairline grid of cells under a BOX_HEAD. */
export const CELL_GRID = 'grid gap-px border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-3'

/** One cell of CELL_GRID. */
export const CELL = 'min-w-0 bg-surface p-5 sm:p-6 lg:p-8'

/** Tinted picture area at the top of a cell. Set `--skill` to colour it. */
export const THUMB = 'relative h-[12.5rem] overflow-hidden rounded-2xl bg-tint sm:h-[14.375rem]'

/** Small uppercase label above a heading. */
export const EYEBROW = 'text-[0.78125rem] font-bold uppercase leading-snug tracking-[0.08em] text-ink-muted'

/** Homepage hero and closing card. */
export const DISPLAY_TITLE =
  'font-display text-[clamp(2.125rem,4.7vw,4.125rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-foreground text-balance'

/** H1 of every page except the homepage. */
export const PAGE_TITLE =
  'font-display text-[clamp(2.25rem,4.6vw,3.75rem)] font-extrabold leading-[1.05] tracking-[-0.038em] text-foreground text-balance'

/** Section h2. One scale across the site. */
export const SECTION_TITLE =
  'font-display text-[clamp(1.875rem,3.6vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-foreground text-balance'

/** Card and cell headings (h3). */
export const CARD_TITLE =
  'font-display text-[1.1875rem] font-bold leading-tight tracking-[-0.022em] text-foreground text-balance'

/** Lead paragraph. */
export const SECTION_LEAD = 'max-w-[56ch] text-[1.0625rem] leading-relaxed text-ink-muted text-pretty sm:text-[1.125rem]'

/** Resting card surface. */
export const CARD = 'rounded-[1.25rem] border border-border bg-surface'

/** Hover treatment for a card that is itself a link: the border darkens, nothing lifts. */
export const CARD_INTERACTIVE = `
  transition-[background-color,border-color] duration-200 ease-out-quint
  hover:border-border-strong
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

const BUTTON_BASE = `
  group inline-flex min-h-[3.125rem] cursor-pointer items-center justify-center gap-2 rounded-[0.875rem] px-5
  text-[1rem] font-bold whitespace-nowrap
  transition-[background-color,border-color,translate,scale] duration-200 ease-out-quint
  hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]
  motion-reduce:transition-colors motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

/** Primary call to action: solid ink. One per screen. */
export const BUTTON_PRIMARY = `${BUTTON_BASE} bg-foreground text-background hover:bg-foreground/90`

/** Secondary call to action: white with a hairline. */
export const BUTTON_SECONDARY = `${BUTTON_BASE} border border-border bg-surface text-foreground hover:border-border-strong`

/** Second action on a dark green card, beside a BUTTON_SECONDARY. */
export const BUTTON_ACCENT = `${BUTTON_BASE} bg-accent text-accent-foreground hover:bg-accent/90`

/** Quiet text link with a trailing arrow. At least 44px tall. */
export const LINK_QUIET = `
  group inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[0.9375rem] font-bold text-foreground
  transition-colors duration-200 hover:text-primary
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

/** Underlined link inside running text. */
export const LINK_TEXT = `
  rounded-sm font-semibold text-primary underline decoration-primary/40 underline-offset-4
  transition-colors duration-200 hover:decoration-primary
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus
`

/** Trailing arrow that nudges right on hover of its `group` parent. */
export const ARROW_NUDGE =
  'transition-[translate] duration-200 ease-out-quint group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0'

/** Form fields on public pages. */
export const FIELD = `
  w-full min-h-[3.25rem] rounded-[0.875rem] border border-border-strong bg-surface px-4 text-[1rem] text-foreground
  placeholder:text-ink-muted/80
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 focus-visible:ring-offset-background
`

/** Soft shadow under a document or a floating picture. */
export const SHADOW_PAPER = 'shadow-[0_24px_48px_-24px_color-mix(in_srgb,var(--color-foreground)_45%,transparent)]'

/** Inline style that exposes a skill's theme colour as `--skill`. */
export function skillAccent(skill: string): Record<string, string> {
  return { '--skill': `var(--color-skill-${skill})` }
}
