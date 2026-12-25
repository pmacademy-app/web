import { describe, it, expect } from 'vitest'
import { renderEmailTemplate } from '@/emails'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import type { OwnerDailySummaryProps } from '@/emails/templates/admin/OwnerDailySummary'

// Automation batch 1: the streak at risk, day 7/14/30 never-started and owner summary templates.

const APP = 'https://app.example.com'
const LESSON_ONE = lessonPath('foundations', 'les_zoyq8a')

/** Buttons are the only inline-block links (components/Button). */
const buttons = (html: string) => [...html.matchAll(/<a href="([^"]*)" style="display:inline-block/g)].map((m) => m[1].replace(/&amp;/g, '&'))

function expectClean({ html, text, subject }: { html: string; text: string; subject: string }) {
  for (const out of [html, text, subject]) {
    expect(out).not.toMatch(/undefined|\bnull\b|NaN|\u2014|midnight/)
  }
  expect(subject.length).toBeLessThan(50)
  expect(text.length).toBeGreaterThan(0)
}

const learner = [
  ['lifecycle.streak_at_risk', `${APP}/dashboard`],
  ...[7, 14, 30].map((day) => [
    `lifecycle.d${day}_never_started`,
    `${APP}${LESSON_ONE}?utm_source=email&utm_medium=lifecycle&utm_campaign=d${day}_never_started`,
  ]),
]

describe.each(learner)('%s', (key, href) => {
  it.each([
    ['minimal', {}],
    ['full', { userName: 'Asha', currentStreak: 5, unsubscribeToken: 'tok123', proofStepText: 'Proof', proofStepUrl: `${APP}/proof` }],
  ])('renders with %s variables, one button and an unsubscribe link', async (_name, extra) => {
    const out = await renderEmailTemplate(key, { sequence: key, appUrl: APP, ...extra })
    expectClean(out)
    expect(buttons(out.html)).toEqual([href])
    expect(out.html).toContain('>Unsubscribe</a>')
    expect(out.html).not.toContain(`${APP}/proof`)
    expect(out.text).toContain(`Hi ${'userName' in extra ? 'Asha' : 'Learner'}`)
    if ('unsubscribeToken' in extra) expect(out.html).toContain('/api/email/unsubscribe?token=tok123')
  })
})

describe('lifecycle.streak_at_risk', () => {
  it('names the streak and links the next lesson when known', async () => {
    const lessonUrl = `${APP}/academy/discovery/user-interviews`
    const out = await renderEmailTemplate('lifecycle.streak_at_risk', {
      sequence: 'lifecycle.streak_at_risk',
      currentStreak: 5,
      lessonTitle: 'User interviews',
      lessonUrl,
    })
    expect(out.text).toContain('Your 5-day streak needs one lesson today')
    expect(out.text).toContain('Next lesson: User interviews')
    expect(buttons(out.html)).toEqual([lessonUrl])
    expect(out.text).not.toMatch(/freeze/i)
  })
})

describe('owner.daily_summary', () => {
  const render = (props: OwnerDailySummaryProps) => renderEmailTemplate('owner.daily_summary', { ...props })
  const adminUrl = 'https://admin.example.com'

  it('says nothing is waiting when empty', async () => {
    const out = await render({ needsYou: [{ label: 'Capstones to review', count: 0 }] })
    expectClean(out)
    expect(out.text).toContain('Nothing is waiting for you')
    expect(out.text).not.toContain('Capstones to review')
    expect(out.text).not.toMatch(/Problems|Week in numbers|Unsubscribe/)
    expect(buttons(out.html)).toEqual([])
  })

  it('lists only waiting items, yesterday, problems and one button when busy', async () => {
    const out = await render({
      date: '25 December 2026',
      adminUrl,
      needsYou: [
        { label: 'Capstones to review', count: 3, url: `${adminUrl}/capstones` },
        { label: 'Fellow requests', count: 0, url: `${adminUrl}/fellows` },
      ],
      yesterday: [{ label: 'Signups', value: 0 }],
      problems: [{ message: '2 emails failed', url: `${adminUrl}/emails` }],
    })
    expectClean(out)
    expect(out.text).toContain('Capstones to review: 3')
    expect(out.html).toContain(`href="${adminUrl}/capstones"`)
    expect(out.text).not.toContain('Fellow requests')
    expect(out.text).toContain('Signups: 0')
    expect(out.text).toContain('2 emails failed')
    expect(out.html).toContain(`href="${adminUrl}/emails"`)
    expect(buttons(out.html)).toEqual([adminUrl])
  })

  it('shows an unreadable number as unreadable, not as zero or nothing waiting', async () => {
    const out = await render({
      needsYou: [{ label: 'New feedback', count: null }],
      yesterday: [{ label: 'Signups', value: null }],
    })
    expectClean(out)
    expect(out.text).toContain('New feedback: could not be read')
    expect(out.text).toContain('Signups: could not be read')
    expect(out.text).not.toContain('Nothing is waiting')
  })

  it('adds the week in numbers when the caller passes it (Mondays)', async () => {
    const out = await render({
      week: [
        { label: 'Signups', thisWeek: 12, lastWeek: 9 },
        { label: 'First lessons', thisWeek: 4, lastWeek: 6 },
        { label: 'Active learners', thisWeek: 7, lastWeek: 7 },
        { label: 'Emails sent', thisWeek: null, lastWeek: 80 },
      ],
    })
    expectClean(out)
    const text = out.text.replace(/ +/g, ' ')
    expect(text).toContain('Week in numbers')
    expect(text).toContain('12 in the last 7 days, 9 in the 7 before, change: +3')
    expect(text).toContain('change: -2')
    expect(text).toContain('change: no change')
    expect(text).toContain('could not be read in the last 7 days, 80 in the 7 before, change: could not be read')
  })
})

describe('address confirmation', () => {
  it('says something different for a new account and for an email change', async () => {
    const vars = { userName: 'Asha', verificationUrl: `${APP}/confirm` }
    const signup = await renderEmailTemplate('auth.verify_email', vars)
    expect(signup.text).toContain('Confirm my email')
    expect(signup.text).not.toMatch(/email change/i)
    const change = await renderEmailTemplate('auth.email_change_verify', vars)
    expect(change.text).toContain('Confirm the change')
    expect(change.text).toContain('reset your password')
  })
})
