import { describe, it, expect, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import {
  brevoTransactionalReserve,
  laneFor,
  laneProviders,
  marketingDailyCap,
  msUntilNextUtcDay,
  providerDailyLimit,
  totalDailyCapacity,
} from '@/lib/notifications/email-lanes'
import { providerFromEmail } from '@/lib/email'

const ENV_KEYS = ['RESEND_DAILY_LIMIT', 'BREVO_DAILY_LIMIT', 'BREVO_TRANSACTIONAL_RESERVE', 'RESEND_FROM_EMAIL', 'BREVO_FROM_EMAIL']
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]))
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('daily limits (spec: Resend 100, Brevo 300, 20 reserved)', () => {
  it('defaults to the providers free-plan limits', () => {
    for (const k of ENV_KEYS) delete process.env[k]
    expect(providerDailyLimit('resend')).toBe(100)
    expect(providerDailyLimit('brevo')).toBe(300)
    expect(brevoTransactionalReserve()).toBe(20)
    expect(marketingDailyCap()).toBe(280)
    expect(totalDailyCapacity()).toBe(400)
  })

  it('can be tuned by env without a code change', () => {
    process.env.BREVO_DAILY_LIMIT = '500'
    process.env.BREVO_TRANSACTIONAL_RESERVE = '50'
    expect(marketingDailyCap()).toBe(450)
  })
})

describe('lanes', () => {
  it.each([
    ['auth.verify_email', 'transactional'],
    ['auth.password_reset', 'transactional'],
    ['onboarding.welcome', 'transactional'],
    ['achievement.badge_earned', 'transactional'],
    ['learning.capstone_reviewed', 'transactional'],
    ['learning.daily_reminder', 'marketing'],
    ['learning.weekly_recap', 'marketing'],
    ['lifecycle.streak_broken', 'marketing'],
    ['nudge.portfolio_ready', 'marketing'],
    ['marketing.weekly_digest', 'marketing'],
  ])('%s goes in the %s lane', (templateKey, lane) => {
    expect(laneFor({ templateKey })).toBe(lane)
  })

  it('any broadcast or bulk-priority row is marketing, but auth never is', () => {
    expect(laneFor({ templateKey: 'onboarding.welcome', broadcastId: 'b1' })).toBe('marketing')
    expect(laneFor({ templateKey: 'onboarding.welcome', priority: 10 })).toBe('marketing')
    expect(laneFor({ templateKey: 'auth.verify_email', broadcastId: 'b1', priority: 10 })).toBe('transactional')
  })

  it('transactional tries Resend then Brevo; marketing is Brevo only, capped at 280', () => {
    for (const k of ENV_KEYS) delete process.env[k]
    expect(laneProviders('transactional')).toEqual([
      { provider: 'resend', limit: 100 },
      { provider: 'brevo', limit: 300 },
    ])
    expect(laneProviders('marketing')).toEqual([{ provider: 'brevo', limit: 280 }])
  })

  it('rolls marketing over to just after the next 00:00 UTC', () => {
    const now = new Date('2026-11-29T22:00:00Z')
    const ms = msUntilNextUtcDay(now, 0)
    expect(new Date(now.getTime() + ms).toISOString()).toBe('2026-11-30T00:00:00.000Z')
  })
})

describe('senders (spec: @mail.prodily.app per provider)', () => {
  it('each provider uses its own sender setting, falling back to the other', () => {
    process.env.RESEND_FROM_EMAIL = 'Team Prodily <hello@mail.prodily.app>'
    process.env.BREVO_FROM_EMAIL = 'Prodily <news@mail.prodily.app>'
    expect(providerFromEmail('resend')).toBe('Team Prodily <hello@mail.prodily.app>')
    expect(providerFromEmail('brevo')).toBe('Prodily <news@mail.prodily.app>')
    delete process.env.BREVO_FROM_EMAIL
    expect(providerFromEmail('brevo')).toBe('Team Prodily <hello@mail.prodily.app>')
  })
})

describe('wiring', () => {
  const root = path.resolve(__dirname, '../..')
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')

  it('the queue reserves by lane, spaces marketing, and never fails marketing over', () => {
    const src = read('lib/notifications/queue/processor.ts')
    expect(src).toContain('const reservation = await reserveQueueProviderQuota(lane)')
    expect(src).toContain("if (lane === 'marketing') await takeMarketingSlot()")
    expect(src).toContain("{ allowFailover: lane !== 'marketing' && reservation.laneStart }")
    expect(src).toContain('marketingStarted >= MARKETING_SENDS_PER_RUN')
    expect(src).toContain("lane === 'marketing' ? msUntilNextUtcDay() : 60 * 60 * 1000")
    expect(src).toContain('Math.max(automationsState.dailyLimit, totalDailyCapacity())')
  })

  it('direct sends (auth emails) use the transactional lane', () => {
    expect(read('lib/email-governance.ts')).toContain("const steps = usableLaneProviders('transactional', isProviderConfigured)")
  })

  it('a queue row cannot choose the sender', () => {
    const src = read('lib/notifications/queue/processor.ts')
    const fn = src.slice(src.indexOf('export function buildQueueProviderVariables'), src.indexOf('async function reserveQueueProviderQuota'))
    expect(fn).not.toMatch(/^\s+fromEmail:/m)
    expect(fn).toContain('subject: rendered.subject')
  })
})
