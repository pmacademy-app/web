import { appOrigin, MARKETING_ORIGIN } from '@/lib/hosts'

/**
 * Adds `em=<email_queue id>` to every link to our own site in a rendered email, so
 * /api/email/visit can tell which email was opened in a browser.
 */
export function tagEmailLinks<T extends { html: string; text: string }>(email: T, queueId: string): T {
  try {
    const origins = new Set([MARKETING_ORIGIN, appOrigin()])
    const tag = (link: string, join: string): string => {
      try {
        const url = new URL(link.replaceAll('&amp;', '&'))
        if (!origins.has(url.origin) || url.pathname === '/api' || url.pathname.startsWith('/api/')) return link
        if (url.searchParams.has('em')) return link
      } catch {
        return link
      }
      // Appended to the original string so the existing query and hash are not re-encoded.
      const hash = link.indexOf('#')
      const base = hash < 0 ? link : link.slice(0, hash)
      const glue = !base.includes('?') ? '?' : base.endsWith('?') || base.endsWith(join) ? '' : join
      return `${base}${glue}em=${encodeURIComponent(queueId)}${hash < 0 ? '' : link.slice(hash)}`
    }
    return {
      ...email,
      html: email.html.replace(
        /(\shref\s*=\s*)(["'])(.*?)\2/gi,
        (_, attr: string, quote: string, link: string) => `${attr}${quote}${tag(link, '&amp;')}${quote}`
      ),
      // Sentence punctuation after a bare URL is not part of it.
      text: email.text.replace(/https?:\/\/[^\s<>"'()[\]]*[^\s<>"'()[\].,;:!?]/g, (link) => tag(link, '&')),
    }
  } catch {
    // Measuring must never stop a send.
    return email
  }
}
