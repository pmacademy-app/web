import { marked } from 'marked'
import { sanitizeHtml } from '@/lib/markdown/sanitize-html'
import { cn } from '@/lib/utils'

/** Headings, lists and tables for capstone markdown. Tables scroll sideways on a small screen. */
export const CAPSTONE_MARKDOWN = cn(
  'text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]',
  '[&_p]:my-3 [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:text-xl [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-lg [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base',
  '[&_:is(h1,h2,h3,h4)]:font-serif [&_:is(h1,h2,h3,h4)]:font-bold [&>:first-child]:mt-0',
  '[&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_:is(ul,ol)_:is(ul,ol)]:my-1.5',
  '[&_a]:text-primary [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-4',
  '[&_table]:my-3 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_:is(th,td)]:border [&_:is(th,td)]:border-border [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-1.5 [&_:is(th,td)]:text-left [&_:is(th,td)]:align-top [&_th]:bg-secondary/60 [&_th]:font-semibold',
  '[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border [&_pre]:bg-secondary/40 [&_pre]:p-3 [&_code]:font-mono [&_code]:text-xs'
)

/** Markdown from a brief, sanitized. */
export function CapstoneMarkdown({ content, className }: { content: string; className?: string }) {
  const html = sanitizeHtml(marked.parse(content, { async: false }))
  return <div className={cn(CAPSTONE_MARKDOWN, className)} dangerouslySetInnerHTML={{ __html: html }} />
}
