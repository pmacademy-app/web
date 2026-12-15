import { describe, it, expect, afterEach } from 'vitest'
import { renderToString } from 'react-dom/server'
import { SignupLink } from '@/components/marketing/signup-link'
import { withForwardedUtm } from '@/lib/attribution/signup-attribution'

describe('SignupLink', () => {
  afterEach(() => undefined)
  it('server-renders the plain signup href (no utm, so static pages stay static)', () => {
    const html = renderToString(<SignupLink className="x">Start Learning Free</SignupLink>)
    expect(html).toContain('href="/signup"')
    expect(html).not.toContain('utm_')
  })
  it('upgrade uses the sanitized utm from the page URL', () => {
    expect(withForwardedUtm('/signup', '?utm_source=Instagram&utm_medium=social&utm_campaign=bad%20one')).toBe(
      '/signup?utm_source=instagram&utm_medium=social'
    )
  })
})
