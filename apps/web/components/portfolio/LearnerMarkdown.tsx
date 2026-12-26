import { Marked, type Token } from 'marked'
import { sanitizeHtml } from '@/lib/markdown/sanitize-html'
import { cn } from '@/lib/utils'

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Markdown a learner wrote, on a page anyone can open. Stricter than briefs we write ourselves:
 * typed HTML is shown as text (so nobody can restyle or cover the page) and pictures become
 * their description (so a visitor's browser never calls an address the learner picked).
 */
const learnerMarked = new Marked({
  gfm: true,
  // The page printed line breaks as typed before, so they are kept.
  breaks: true,
  renderer: {
    html: ({ text }) => escapeHtml(text),
    image: ({ text }) => escapeHtml(text),
  },
})

/**
 * Text that would be too heavy to format: a table row is padded to the header's width, so a
 * small text can become megabytes of cells. No real document comes near this.
 */
function hasHugeTable(content: string): boolean {
  const lines = content.split('\n')
  const widest = lines.reduce((max, line) => Math.max(max, line.split('|').length), 0)
  return widest * lines.length > 50_000
}

/** Formatted text, or the text as typed when it cannot be formatted (very deep nesting throws). */
export function learnerMarkdownToHtml(content: string, topHeading: number): string {
  if (!hasHugeTable(content)) {
    try {
      return format(content, topHeading)
    } catch {
      // Falls through to the plain text.
    }
  }
  return `<p>${escapeHtml(content).replace(/\r?\n/g, '<br>')}</p>`
}

function format(content: string, topHeading: number): string {
  const tokens = learnerMarked.lexer(content)
  const headings: Extract<Token, { type: 'heading' }>[] = []
  learnerMarked.walkTokens(tokens, (token) => {
    if (token.type === 'heading') headings.push(token as (typeof headings)[number])
  })
  // Learners start at any level; the document's own order is kept under the page's headings.
  const top = Math.min(...headings.map((h) => h.depth))
  for (const heading of headings) heading.depth = Math.min(6, heading.depth - top + topHeading)
  // Links are the learner's own: they pass no search ranking from this site.
  return sanitizeHtml(learnerMarked.parser(tokens)).replaceAll('<a href=', '<a rel="nofollow ugc noopener" href=')
}

const PROSE = cn(
  'text-[1.0625rem] leading-[1.7] text-foreground [overflow-wrap:anywhere] [&>:first-child]:mt-0 [&>:last-child]:mb-0',
  '[&_p]:my-4 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
  '[&_:is(h2,h3,h4,h5,h6)]:mt-9 [&_:is(h2,h3,h4,h5,h6)]:mb-3 [&_:is(h2,h3,h4,h5,h6)]:font-display [&_:is(h2,h3,h4,h5,h6)]:text-[1.1875rem] [&_:is(h2,h3,h4,h5,h6)]:font-bold [&_:is(h2,h3,h4,h5,h6)]:leading-tight [&_:is(h2,h3,h4,h5,h6)]:tracking-[-0.022em]',
  '[&_ul]:my-4 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_:is(ul,ol)_:is(ul,ol)]:my-1.5',
  '[&_blockquote]:my-5 [&_blockquote]:border-l-[3px] [&_blockquote]:border-brand [&_blockquote]:pl-5 [&_hr]:my-8 [&_hr]:border-border',
  '[&_table]:my-5 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:text-[0.9375rem] [&_:is(th,td)]:min-w-20 [&_:is(th,td)]:border [&_:is(th,td)]:border-border [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2 [&_:is(th,td)]:text-left [&_:is(th,td)]:align-top [&_th]:bg-surface-muted [&_th]:font-semibold',
  '[&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-surface-muted [&_pre]:p-4 [&_code]:font-mono [&_code]:text-[0.875em]',
)

/** Server component: the formatter never reaches the browser. */
export function LearnerMarkdown({ content, topHeading, className }: { content: string; topHeading: 2 | 3; className?: string }) {
  return <div className={cn(PROSE, className)} dangerouslySetInnerHTML={{ __html: learnerMarkdownToHtml(content, topHeading) }} />
}
