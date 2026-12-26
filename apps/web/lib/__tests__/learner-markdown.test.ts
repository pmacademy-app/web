import { describe, expect, it } from 'vitest'
import { learnerMarkdownToHtml } from '@/components/portfolio/LearnerMarkdown'
import { markdownToPlainText } from '@/lib/markdown/plain-text'

const DOC = '## Problem\n\n- **Fast** checkout\n\n### Data\n\n| Metric | Now |\n|---|---|\n| Orders | 12 |'

describe('learnerMarkdownToHtml', () => {
  it('formats headings, lists and tables, with headings under the page title', () => {
    const html = learnerMarkdownToHtml(DOC, 2)
    expect(html).toContain('<h2>Problem</h2>')
    expect(html).toContain('<h3>Data</h3>')
    expect(html).toContain('<strong>Fast</strong>')
    expect(html).toContain('<td>Orders</td>')
    expect(html).not.toMatch(/##|\|/)
    expect(learnerMarkdownToHtml('# A\n\n### B', 3)).toMatch(/<h3>A<\/h3>\s*<h5>B<\/h5>/)
  })

  it('keeps typed line breaks and plain text', () => {
    expect(learnerMarkdownToHtml('one\ntwo', 2)).toMatch(/one<br ?\/?>\s*two/)
  })

  it('shows typed HTML as text, drops pictures and unsafe links, and marks links', () => {
    const html = learnerMarkdownToHtml(
      '<div class="fixed inset-0">x</div>\n\n<script>alert(1)</script>\n\n![pic](https://evil.test/p.png) [a](javascript:alert(1)) [b](https://ok.test) hi <b onclick="x">y</b>',
      2,
    )
    expect(html).not.toMatch(/<(div|script|img|b)\b/)
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('evil.test')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('<a rel="nofollow ugc noopener" href="https://ok.test">b</a>')
  })
})

describe('hostile text', () => {
  it('shows text that is nested too deeply, or a huge table, as typed', () => {
    for (const text of ['- '.repeat(3000) + 'x', '>'.repeat(5000) + 'x']) {
      expect(learnerMarkdownToHtml(text, 2)).toContain('x')
    }
    const table = `${'|a'.repeat(100)}|\n${'|-'.repeat(100)}|\n${'|b\n'.repeat(5000)}<b>`
    const html = learnerMarkdownToHtml(table, 2)
    expect(html).not.toContain('<table')
    expect(html).toContain('&lt;b&gt;')
    expect(html.length).toBeLessThan(100_000)
  })

  it('previews long runs of symbols quickly', () => {
    const started = performance.now()
    for (const s of ['-', '- ', '|', '| ', '*', '_', '`', '>', '> ', '[', '![', '(', ' ', '--- |', '*a ']) {
      markdownToPlainText(s.repeat(1500).slice(0, 1499) + 'x')
    }
    expect(performance.now() - started).toBeLessThan(1000)
  })
})

describe('markdownToPlainText', () => {
  it('removes the symbols and keeps the words', () => {
    expect(markdownToPlainText(DOC)).toBe('Problem\nFast checkout\nData\nMetric, Now\nOrders, 12')
    expect(markdownToPlainText('> *Note:* see [the doc](https://x.test) for `snake_case_name`')).toBe(
      'Note: see the doc for snake_case_name',
    )
    expect(markdownToPlainText('2 * 3 * 4 and -5 degrees')).toBe('2 * 3 * 4 and -5 degrees')
  })
})
