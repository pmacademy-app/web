/**
 * Markdown to plain text for a short preview. Safe to import from client code.
 * The result is printed as text, never as HTML.
 */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .filter((line) => !/^(?=.*---)[\s|:-]+$/.test(line) && !/^\s*(```|~~~)/.test(line))
    .map((line) =>
      line
        .replace(/^\s*(>\s*)*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?)?/, '')
        .replace(/^\||\|\s*$/g, '')
        .replace(/\s*\|\s*/g, ', ')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
        .replace(/(^|[\s(])([*_])(\S(?:.*?\S)?)\2(?=$|[\s).,;:!?])/g, '$1$3')
        .trim(),
    )
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}
