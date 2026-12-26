/** /learners shows ten, keeps the rest behind "View all", and never mentions capstones. */
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn() }))
// The global setup drops href from next/link. Render a real anchor.
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}))
vi.mock('@/lib/portfolio/learner-directory', () => ({ getDirectoryLearners: h.get }))

import LearnersPage from '@/app/(marketing)/learners/page'
import { LearnersSection } from '@/components/marketing/sections/learners'

const learners = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    username: `user-${i + 1}`, name: `User ${i + 1}`, avatarUrl: null, initials: 'U', level: 2, badges: 1, lessons: 3,
  }))
const page = async (n: number) => {
  h.get.mockResolvedValue(learners(n))
  return renderToStaticMarkup(await LearnersPage())
}
const portfolios = (html: string) => [...html.matchAll(/href="[^"]*\/p\/user-\d+"/g)].length

beforeEach(() => {
  h.get.mockReset()
})

describe('/learners', () => {
  it('shows ten and puts the rest behind View all', async () => {
    const html = await page(34)
    const [first, rest] = html.split('<details')
    expect(portfolios(first)).toBe(10)
    expect(portfolios(rest)).toBe(24)
    expect(rest).toContain('View all 34 learners')
    expect(rest).toContain('start="11"')
    expect(html).toContain('1 badge<')
    expect(html).not.toMatch(/capstone/i)
  })

  it('needs no button for ten or fewer, and says so when nobody is listed', async () => {
    expect(await page(10)).not.toContain('<details')
    expect(await page(0)).toContain('No learners are listed yet.')
  })
})

describe('homepage section', () => {
  it('shows five once three are listed, and nothing on fewer or on a failed read', async () => {
    h.get.mockResolvedValue(learners(12))
    expect(portfolios(renderToStaticMarkup(await LearnersSection()))).toBe(5)
    h.get.mockResolvedValue(learners(2))
    expect(await LearnersSection()).toBeNull()
    h.get.mockRejectedValue(new Error('down'))
    expect(await LearnersSection()).toBeNull()
  })
})
