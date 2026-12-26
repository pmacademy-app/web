/** Old or half-typed profile links must not stop someone saving the rest of their settings. */
import { describe, expect, it } from 'vitest'
import { validateWritableUrl, withHttps } from '@/lib/portfolio/portfolio'
import { updatePortfolioSettings, type PortfolioSettingsData } from '@/lib/portfolio/portfolio-db'
import { profileUpdateSchema } from '@/lib/api/contracts/settings'

const base: PortfolioSettingsData = {
  username: 'ada', name: 'Ada', bio: '', avatarUrl: '', linkedinUrl: '', githubUrl: '', websiteUrl: '',
  isPortfolioPublic: false, showInDirectory: false,
} as PortfolioSettingsData

async function save(sent: Partial<PortfolioSettingsData>, stored: Record<string, string | null> = {}) {
  const written: Record<string, unknown>[] = []
  const query: Record<string, unknown> = {
    limit: async () => ({ data: [] }),
    maybeSingle: async () => ({ data: { username: 'ada', ...stored } }),
    update: (values: Record<string, unknown>) => {
      written.push(values)
      return { eq: async () => ({ error: null }) }
    },
  }
  for (const step of ['select', 'eq', 'neq', 'ilike']) query[step] = () => query
  await updatePortfolioSettings({ from: () => query } as never, 'u1', { ...base, ...sent })
  return written[0]
}

describe('withHttps', () => {
  it.each([
    ['www.linkedin.com/in/ada', 'https://www.linkedin.com/in/ada'],
    [' github.com/ada ', 'https://github.com/ada'],
    ['https://ada.dev', 'https://ada.dev'],
    ['http://ada.dev', 'http://ada.dev'],
    ['', ''],
  ])('%s becomes %s', (typed, expected) => {
    expect(withHttps(typed)).toBe(expected)
  })

  it.each(['ada@example.com', 'file:///C:/cv.pdf', 'javascript:alert(1)', '//evil.com', 'my linkedin', 'ada', 'evil.com@bank.com'])(
    'leaves %s refused',
    (value) => expect(validateWritableUrl(withHttps(value))).toBe(false)
  )
})

describe('saving portfolio settings', () => {
  it('adds the missing https:// and saves the switch', async () => {
    const row = await save({ linkedinUrl: 'www.linkedin.com/in/ada' }, { linkedin_url: 'www.linkedin.com/in/ada' })
    expect(row).toMatchObject({ linkedin_url: 'https://www.linkedin.com/in/ada', show_in_directory: false })
  })

  it.each(['http://ada.dev', 'ada@example.com', 'file:///C:/cv.pdf'])('lets an untouched old value through: %s', async (old) => {
    expect(await save({ websiteUrl: old }, { website_url: old })).toMatchObject({ website_url: old, show_in_directory: false })
  })

  it.each([
    ['LinkedIn', { linkedinUrl: 'javascript:alert(1)' }],
    ['GitHub', { githubUrl: 'http://github.com/ada' }],
    ['Website', { websiteUrl: 'my site' }],
  ])('still refuses a new bad %s link', async (label, sent) => {
    await expect(save(sent, { linkedin_url: 'old', github_url: 'old', website_url: 'old' })).rejects.toThrow(`${label} URL must start with https://`)
  })
})

describe('profile and onboarding payload', () => {
  it('adds the missing https:// and still refuses what is not a link', () => {
    expect(profileUpdateSchema.parse({ linkedin_url: 'www.linkedin.com/in/ada', github_url: null })).toEqual({
      linkedin_url: 'https://www.linkedin.com/in/ada',
      github_url: null,
    })
    expect(profileUpdateSchema.safeParse({ website_url: 'ada@example.com' }).success).toBe(false)
  })
})
