import { afterEach, describe, expect, it, vi } from 'vitest'
import { writeCookieConsent } from '@/hooks/use-cookie-consent'
import { hasOptionalCookieConsent, readLatestCookieConsent } from '@/lib/legal/cookie-consent'

/** Records every cookie written while the page is on `host`. */
function writeOn(host: string): string[] {
  const writes: string[] = []
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubGlobal('window', {
    location: { host, hostname: host, protocol: 'https:', reload: vi.fn() },
    dispatchEvent: vi.fn(),
  })
  vi.stubGlobal('document', {
    get cookie() {
      return ''
    },
    set cookie(value: string) {
      writes.push(value)
    },
  })
  writeCookieConsent('rejected')
  return writes.filter((write) => write.startsWith('prodily_cookie_consent='))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('one cookie answer for the site and the dashboard', () => {
  it.each(['prodily.app', 'dashboard.prodily.app'])('shares the answer when given on %s', (host) => {
    const [removeOld, save] = writeOn(host)
    expect(removeOld).toContain('Max-Age=0')
    expect(removeOld).not.toContain('Domain=')
    expect(save).toContain('rejected')
    expect(save).toContain('Domain=.prodily.app')
  })

  it('saves a host-only answer on a preview address, where the shared domain is refused', () => {
    const writes = writeOn('prodily-git-branch.vercel.app')
    expect(writes).toHaveLength(1)
    expect(writes[0]).not.toContain('Domain=')
  })

  it('lets a later rejection outrank an old acceptance, in either order', () => {
    const accepted = `prodily_cookie_consent=${encodeURIComponent('accepted|2026-09-23|2026-10-01T00:00:00.000Z')}`
    const rejected = `prodily_cookie_consent=${encodeURIComponent('rejected|2026-09-23|2026-12-26T00:00:00.000Z')}`
    for (const cookies of [`${accepted}; ${rejected}`, `a=1; ${rejected}; ${accepted}`]) {
      expect(readLatestCookieConsent(cookies)).toContain('rejected')
      expect(hasOptionalCookieConsent(readLatestCookieConsent(cookies))).toBe(false)
    }
    expect(readLatestCookieConsent('a=1')).toBeNull()
  })
})
