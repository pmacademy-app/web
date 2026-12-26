import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn(async () => ({ error: null as { code: string; message: string } | null })))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => ({ rpc }) }))

import { POST } from '@/app/api/clicks/route'
import { clickPage, normalizeClick } from '../clicks'

const link = async (target: string, page = '/') => (await normalizeClick({ path: page, target, kind: 'link' }))?.target
const button = async (target: string) => (await normalizeClick({ path: '/dashboard', target, kind: 'button' }))?.target

describe('clickPage', () => {
  it.each([
    ['/dashboard?eid=11111111-2222-4333-8444-555555555555', '/dashboard'],
    ['/academy/discovery/les_001#quiz', '/academy/[section]/[lesson]'],
    ['/academy/l/les_001', '/academy/l/[lesson]'],
    ['/capstones/discovery/', '/capstones/[module]'],
    ['/p/someone/capstones/discovery', '/p'],
    ['/verify/PMA-2026-ABCD1234', '/verify'],
    ['/curriculum', '/curriculum'],
  ])('%s is counted as %s', async (address, page) => {
    expect(await clickPage(address)).toBe(page)
  })

  it.each(['/admin', '/admin/users', '/reset-password?token=abc', '/unsubscribe/abc', '/api/email/unsubscribe', '/x'])(
    'does not count %s',
    async (address) => expect(await clickPage(address)).toBeNull()
  )

  it('knows every signed-in page', async () => {
    const root = path.resolve(__dirname, '../../app')
    for (const group of ['(app)', 'onboarding']) {
      for (const file of readdirSync(path.join(root, group), { recursive: true }) as string[]) {
        if (!file.endsWith('page.tsx')) continue
        const address = path.join(group === '(app)' ? '' : group, file).replaceAll('\\', '/').replace(/\/?page\.tsx$/, '')
        expect(await clickPage(`/${address.replace(/\[\w+\]/g, 'abc')}`), file).not.toBeNull()
      }
    }
  })
})

describe('normalizeClick', () => {
  it('never cuts an emoji in half, which the database would refuse', async () => {
    expect(await button('a' + '\u{1F600}'.repeat(60))).toBe('a' + '\u{1F600}'.repeat(59))
  })

  it('names a link by where it goes, never by id, query or address', async () => {
    expect(await link('/academy/discovery/les_001?eid=abc')).toBe('to /academy/[section]/[lesson]')
    expect(await link('https://dashboard.prodily.app/p/someone')).toBe('to /p')
    expect(await link('https://www.linkedin.com/in/someone?x=1')).toBe('to www.linkedin.com')
    expect(await link('https://someone.example/', '/p/someone')).toBe('to another site')
    expect(await link('/reset-password?token=abc')).toBe('to another page')
    expect(await link('mailto:someone@example.com')).toBe('to email')
    expect(await link('tel:+911234567890')).toBe('to phone')
    expect(await link('#faq')).toBe('to a section of this page')
  })

  it('cleans a button label', async () => {
    expect(await button('  Claim   50\n XP ')).toBe('Claim ## XP')
    expect(await button('Send to someone@example.com')).toBe('button without a label')
    expect(await button('@somehandle')).toBe('button without a label')
    expect(await button('  ')).toBe('button without a label')
    expect(await button('a'.repeat(90))).toHaveLength(60)
  })
})

describe('POST /api/clicks', () => {
  const send = (body: unknown) =>
    POST(new NextRequest('https://prodily.app/api/clicks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }))
  const click = { path: '/verify/ABC', target: 'Share', kind: 'button' }
  beforeEach(() => rpc.mockClear())

  it('saves only the cleaned clicks', async () => {
    expect((await send({ clicks: [click, { ...click, path: '/admin' }] })).status).toBe(204)
    expect(rpc).toHaveBeenCalledWith('add_clicks', { p_clicks: [{ path: '/verify', target: 'Share', kind: 'button' }] })
  })

  it('answers the same before the SQL is applied', async () => {
    rpc.mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'no function' } })
    expect((await send({ clicks: [click] })).status).toBe(204)
  })

  it.each([
    { clicks: Array(26).fill(click) },
    { clicks: [{ ...click, userId: 'u1' }] },
    { clicks: [{ ...click, kind: 'field' }] },
    { clicks: [click], extra: 1 },
  ])('refuses a body outside the shape', async (body) => {
    expect((await send(body)).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })
})

it('gives the notification card a fixed label, because its text can name another learner', () => {
  const card = readFileSync(path.join(process.cwd(), 'components/notifications/NotificationItemCard.tsx'), 'utf8')
  const buttons = card.match(/<div(?:(?!>\n)[^])*role="button"(?:(?!>\n)[^])*/g) ?? []
  expect(buttons).toHaveLength(1)
  expect(buttons[0]).toContain('data-track="Notification"')
})

it('gives the suggested username button a fixed label, because its text comes from the learner\'s name', () => {
  const form = readFileSync(path.join(process.cwd(), 'components/settings/PortfolioSettingsForm.tsx'), 'utf8')
  expect(form.match(/<button(?:(?!<\/button>)[^])*\{suggestedUsername\}/)?.[0]).toContain('data-track="Use suggested username"')
})
