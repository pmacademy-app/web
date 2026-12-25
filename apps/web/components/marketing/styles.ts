/**
 * Shared class recipes for the public website.
 *
 * Plain strings, not components, so server sections can use them without crossing a
 * client boundary. Anything that varies per call site (spacing, alignment) stays there.
 * Server components for the framed sky, page heads, closing card, split section and
 * FAQ row are in components/marketing/site/page-parts.tsx.
 *
 * ## The system (redesign of 25 December 2026)
 *
 * - White page, navy ink, hairlines. No cream, dot grid or clay art.
 * - Colour tokens are overridden under `.site-root` (app/globals.css), so the ordinary
 *   utilities (`text-primary`, `border-border`, `bg-surface-muted`) give the website look.
 *   `brand` green is for decoration and icons; readable green text is `primary`.
 * - Structure comes from space, hairline rows (split sections) and tint panels, with the
 *   cloud sky only at the main moments. White sheets carry documents on sky or tint.
 * - Main buttons are navy. On the sky: BUTTON_WHITE first, BUTTON_GLASS second.
 * - Headings are Wix Madefor Display 700, body is Wix Madefor Text (app/site-fonts.ts).
 * - Motion is transform and opacity only, and off under prefers-reduced-motion.
 *
 * Export names are shared by many pages, so they stay stable.
 */

/** Horizontal container for page copy: 1200px of content. */
export const CONTAINER = 'mx-auto w-full max-w-[1280px] px-5 md:px-10'

/** Horizontal container for a BOX: narrower gutters, because the box has its own padding. */
export const BOX_WRAP = 'mx-auto w-full max-w-[1224px] px-2 sm:px-3'

/** Space above each section of a page. */
export const SECTION_GAP = 'pt-20 md:pt-[clamp(5rem,8vw,7.5rem)]'

/** Space under the last section, before the closing card or footer. */
export const SECTION_END = 'pb-24 md:pb-[clamp(6rem,10vw,9.375rem)]'

/** Offset for in-page links, so a heading never lands under the fixed header. */
export const SCROLL_OFFSET = 'scroll-mt-[calc(var(--launch-banner-h,0px)+1.5rem)]'

/** White bordered box that holds a section. Prefer space and hairlines on new pages. */
export const BOX = 'overflow-hidden rounded-[1.375rem] border border-border bg-surface sm:rounded-3xl'

/** Header row of a BOX: label and heading left, one optional action right. */
export const BOX_HEAD = 'flex flex-wrap items-end justify-between gap-x-14 gap-y-4 p-6 sm:p-8 lg:p-12'

/** Hairline grid of cells under a BOX_HEAD. */
export const CELL_GRID = 'grid gap-px border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-3'

/** One cell of CELL_GRID. */
export const CELL = 'min-w-0 bg-surface p-5 sm:p-6 lg:p-8'

/** Tinted picture area at the top of a cell. Set `--skill` to colour it. */
export const THUMB = 'relative h-[12.5rem] overflow-hidden rounded-2xl bg-tint sm:h-[14.375rem]'

/** Small quiet label above a heading. */
export const EYEBROW = 'text-[0.875rem] font-medium leading-snug text-ink-muted'

/** Homepage hero and other centred openings. */
export const DISPLAY_TITLE =
  'font-display text-[clamp(2.375rem,5vw,4.5rem)] font-bold leading-[1.06] tracking-[-0.035em] text-foreground text-balance'

/** H1 of every page except the homepage. */
export const PAGE_TITLE = DISPLAY_TITLE

/** Section h2. */
export const SECTION_TITLE =
  'font-display text-[clamp(2.125rem,3.9vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.035em] text-foreground text-balance'

/** Smaller h2: the left column of a split section and headings in running pages. */
export const SPLIT_TITLE =
  'font-display text-[clamp(1.875rem,3vw,2.625rem)] font-bold leading-[1.1] tracking-[-0.035em] text-foreground text-balance'

/** Card, row and cell headings (h3). */
export const CARD_TITLE =
  'font-display text-[clamp(1.3125rem,1.7vw,1.5rem)] font-bold leading-tight tracking-[-0.022em] text-foreground text-balance'

/** Lead paragraph. On the sky add `text-sky-ink`. */
export const SECTION_LEAD = 'max-w-[34em] text-[1.09375rem] leading-[1.55] text-ink-muted text-pretty md:text-[1.1875rem]'

/** White sheet: a document or card resting on the sky or a tint panel. */
export const SHEET =
  'rounded-2xl bg-surface text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-foreground)_6%,transparent),0_30px_60px_-24px_color-mix(in_srgb,var(--color-sky)_35%,transparent)]'

/** Soft green-grey panel. */
export const TINT_PANEL = 'rounded-[1.25rem] bg-surface-muted md:rounded-[1.625rem]'

/** Resting card surface. */
export const CARD = 'rounded-[1.25rem] border border-border bg-surface'

/** Hover treatment for a card that is itself a link: the border darkens, nothing lifts. */
export const CARD_INTERACTIVE = `
  transition-[background-color,border-color] duration-200 ease-out-quint
  hover:border-border-strong
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

const BUTTON_BASE = `
  group inline-flex min-h-[3.25rem] cursor-pointer items-center justify-center gap-2 rounded-[0.875rem] border px-6
  text-[1rem] font-semibold leading-none whitespace-nowrap
  transition-[background-color,border-color,scale] duration-200 ease-out-quint
  active:scale-[0.98] motion-reduce:transition-colors motion-reduce:active:scale-100
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

/** Primary call to action: navy, green on hover. */
export const BUTTON_PRIMARY = `${BUTTON_BASE} border-foreground bg-foreground text-background hover:border-primary hover:bg-primary`

/** Secondary call to action: white with a line. */
export const BUTTON_SECONDARY = `${BUTTON_BASE} border-border-strong bg-surface text-foreground hover:border-foreground`

/** Main action on the sky. */
export const BUTTON_WHITE = `${BUTTON_BASE} border-surface bg-surface text-foreground hover:border-primary-soft hover:bg-primary-soft`

/** Second action on the sky: navy glass. Never use it on a light background. */
export const BUTTON_GLASS = `${BUTTON_BASE} border-surface/40 bg-foreground/30 text-surface hover:bg-foreground/50`

/** Older name for the second action of a closing card, which now sits on the sky. */
export const BUTTON_ACCENT = BUTTON_GLASS

/** Add to a button for the 44px version: cn(BUTTON_PRIMARY, BUTTON_SMALL). */
export const BUTTON_SMALL = 'min-h-11 rounded-xl px-[1.125rem] text-[0.9375rem]'

/** Quiet text link with a trailing arrow. At least 44px tall. */
export const LINK_QUIET = `
  group inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[1rem] font-semibold text-primary
  transition-colors duration-200 hover:text-foreground
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background
`

/** Underlined link inside running text. */
export const LINK_TEXT = `
  rounded-sm font-semibold text-primary underline decoration-1 underline-offset-[5px]
  transition-colors duration-200 hover:text-foreground
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus
`

/** Trailing arrow that nudges right on hover of its `group` parent. */
export const ARROW_NUDGE =
  'transition-[translate] duration-200 ease-out-quint group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0'

/** Form fields on public pages. Give each one a visible label (FIELD_LABEL). */
export const FIELD = `
  w-full min-h-[3.25rem] rounded-xl border border-border-strong bg-surface px-4 text-[1rem] text-foreground
  placeholder:text-ink-muted
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 focus-visible:ring-offset-background
`

/** Label above a field. */
export const FIELD_LABEL = 'mb-1.5 block text-[0.875rem] font-medium text-foreground'

/** Soft shadow under a document or a floating picture. */
export const SHADOW_PAPER = 'shadow-[0_30px_60px_-24px_color-mix(in_srgb,var(--color-sky)_35%,transparent)]'

/** Inline style that exposes a skill's theme colour as `--skill`. */
export function skillAccent(skill: string): Record<string, string> {
  return { '--skill': `var(--color-skill-${skill})` }
}

/** Hairline rows: every child ruled off, with a line under the last one. */
export const HAIRLINE_ROWS = '[&>*]:border-t [&>*]:border-border [&>*:last-child]:border-b'
