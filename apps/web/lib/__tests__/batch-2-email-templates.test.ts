import { describe, it, expect } from 'vitest'
import { renderEmailTemplate } from '@/emails'
import { BRAND } from '@/lib/brand'
import { AUTOMATION_METADATA, DEFAULT_AUTOMATION_TOGGLES } from '@/lib/notifications/automations/service'
import type { EmailAutomationKey } from '@/lib/notifications/automations/types'

// Automation batch 2: follow-up lifecycle emails and campaigns.

const APP = 'https://app.example.com'
const post = { title: 'How to size a problem', url: `${APP}/blog/sizing`, excerpt: 'A short guide.' }
const utm = (url: string, campaign: string) =>
  `${url}${url.includes('?') ? '&' : '?'}utm_source=email&utm_medium=lifecycle&utm_campaign=${campaign}`
const buttons = (html: string) => [...html.matchAll(/<a href="([^"]*)" style="display:inline-block/g)].map((m) => m[1].replace(/&amp;/g, '&'))
const render = (key: string, vars: Record<string, unknown> = {}) =>
  renderEmailTemplate(key, { appUrl: APP, unsubscribeToken: 'tok123', ...vars })

// key, variables, main link, subject, main link with no variables
const cases: Array<[string, Record<string, unknown>, string, string, string]> = [
  ['freeze_used', { currentStreak: 5, lessonUrl: `${APP}/academy/a/b` }, utm(`${APP}/academy/a/b`, 'freeze_used'), 'Your streak freeze has you covered', utm(`${APP}/dashboard`, 'freeze_used')],
  ['d60_quiet', { posts: [post] }, utm(post.url, 'd60_quiet'), 'It has been a while', utm(`${APP}/dashboard`, 'd60_quiet')],
  ['d90_quiet', { posts: [post] }, utm(post.url, 'd90_quiet'), 'Your Prodily account is still here', utm(`${APP}/dashboard`, 'd90_quiet')],
  ['lesson_below_70', { lessonTitle: 'Interviews', lessonUrl: `${APP}/academy/a/b?tab=quiz` }, utm(`${APP}/academy/a/b?tab=quiz`, 'lesson_below_70'), 'Give that quiz another try', utm(`${APP}/academy`, 'lesson_below_70')],
  ['capstone_draft', { capstoneTitle: 'Teardown', capstoneUrl: `${APP}/capstones/discovery` }, utm(`${APP}/capstones/discovery`, 'capstone_draft'), 'Your capstone draft is waiting', utm(`${APP}/capstones`, 'capstone_draft')],
  ['capstone_changes', { capstoneUrl: `${APP}/capstones/discovery` }, utm(`${APP}/capstones/discovery`, 'capstone_changes'), 'Your capstone review asks for changes', utm(`${APP}/capstones`, 'capstone_changes')],
  ['next_module', { moduleTitle: 'Discovery', nextModuleTitle: 'Strategy', nextModuleUrl: `${APP}/academy/s/x` }, utm(`${APP}/academy/s/x`, 'next_module'), 'Your next module is ready', utm(`${APP}/academy`, 'next_module')],
  ['certificate_followup', { certificateTitle: 'Discovery', linkedInUrl: 'https://www.linkedin.com/profile/add?certId=PMA-1' }, 'https://www.linkedin.com/profile/add?certId=PMA-1', 'Add your certificate to LinkedIn', utm(`${APP}/progress/certificates`, 'certificate_followup')],
  ['weekly_digest', { posts: [post], lessonTitle: 'Interviews', lessonUrl: `${APP}/academy/a/b` }, utm(post.url, 'weekly_digest'), post.title, utm(`${APP}/dashboard`, 'weekly_digest')],
]

it('tags links to the public site too', async () => {
  const { html } = await render('lifecycle.d60_quiet', { posts: [{ title: 'A', url: `${BRAND.siteUrl}/blog/a` }] })
  expect(buttons(html)[0]).toBe(utm(`${BRAND.siteUrl}/blog/a`, 'd60_quiet'))
})

describe.each(cases)('lifecycle.%s', (name, vars, href, subject, fallback) => {
  it.each([
    ['all', vars, href, subject],
    ['no', {}, fallback, name === 'weekly_digest' ? 'This week on Prodily' : subject],
  ])('renders with %s variables', async (_label, given, link, expected) => {
    const out = await render(`lifecycle.${name}`, given)
    expect(out.subject).toBe(expected)
    expect(buttons(out.html)).toEqual([link])
    expect(out.html).toContain('/api/email/unsubscribe?token=tok123')
    expect(out.text).toContain('Hi Learner')
    for (const part of [out.html, out.text, out.subject]) expect(part).not.toMatch(/undefined|\bnull\b|NaN|\u2014|midnight/)
  })
})

describe('marketing.campaign', () => {
  const campaign = { subject: 'News', heading: 'Hello', message: 'First.\n\n<b>Second</b>', buttonLabel: 'Read', buttonUrl: 'https://example.org/x' }

  it('splits paragraphs, escapes HTML and links the https button', async () => {
    const out = await render('marketing.campaign', campaign)
    expect(out.subject).toBe('News')
    expect(buttons(out.html)).toEqual([campaign.buttonUrl])
    expect(out.html).toContain('>First.</p>')
    expect(out.html).toContain('&lt;b&gt;Second&lt;/b&gt;')
    expect(out.html).not.toContain('<b>')
    expect(out.html).toContain('/api/email/unsubscribe?token=tok123')
  })

  it.each(['http://example.org', 'javascript:alert(1)', 'not a link', ''])('shows no button for %j', async (buttonUrl) => {
    const out = await render('marketing.campaign', { ...campaign, buttonUrl })
    expect(buttons(out.html)).toEqual([])
  })
})

it('new switches start off, except campaigns and the weekly email', () => {
  const keys = [...cases.map(([name]) => `lifecycle.${name}`), 'contact.auto_reply', 'marketing.campaign'] as EmailAutomationKey[]
  for (const key of keys) {
    expect(AUTOMATION_METADATA.map((meta) => meta.key)).toContain(key)
    expect(DEFAULT_AUTOMATION_TOGGLES[key]).toBe(['marketing.campaign', 'lifecycle.weekly_digest'].includes(key))
  }
})
