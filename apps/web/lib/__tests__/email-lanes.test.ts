import { describe, it, expect, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import {
  brevoTransactionalReserve,
  laneFor,
  laneProviders,
  marketingDailyCap,
  msUntilNextRegularDay,
  msUntilNextUtcDay,
  providerDailyLimit,
  regularPriority,
  resendTransactionalReserve,
  totalDailyCapacity,
  usableLaneProviders,
} from '@/lib/notifications/email-lanes'
import { providerFromEmail } from '@/lib/email'

const ENV_KEYS = ['RESEND_DAILY_LIMIT', 'BREVO_DAILY_LIMIT', 'BREVO_TRANSACTIONAL_RESERVE', 'RESEND_TRANSACTIONAL_RESERVE', 'RESEND_FROM_EMAIL', 'BREVO_FROM_EMAIL']
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]))
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('daily limits (spec: Resend 100, Brevo 300, 20 and 30 reserved)', () => {
  it('defaults to the providers free-plan limits', () => {
    for (const k of ENV_KEYS) delete process.env[k]
    expect(providerDailyLimit('resend')).toBe(100)
    expect(providerDailyLimit('brevo')).toBe(300)
    expect(brevoTransactionalReserve()).toBe(20)
    expect(marketingDailyCap()).toBe(280)
    expect(totalDailyCapacity()).toBe(400)
    expect(resendTransactionalReserve()).toBe(30)
  })

  it('can be tuned by env without a code change', () => {
    process.env.BREVO_DAILY_LIMIT = '500'
    process.env.BREVO_TRANSACTIONAL_RESERVE = '50'
    expect(marketingDailyCap()).toBe(450)
  })
})

describe('lanes', () => {
  // Every template with its lane and queue priority (null: important mail).
  it.each<[string, number | null]>([
    ['auth.verify_email', null],
    ['auth.password_reset', null],
    ['auth.email_change_verify', null],
    ['auth.welcome', null],
    ['achievement.certificate', null],
    ['achievement.fellow_granted', null],
    ['learning.capstone_reviewed', null],
    ['achievement.capstone_published', null], // carries the reviewer's feedback
    ['admin.direct_message', null],
    ['lifecycle.streak_at_risk', 11],
    ['lifecycle.freeze_used', 11],
    ['achievement.badge_earned', 12],
    ['achievement.level_up', 12],
    ['learning.module_complete', 12],
    ['achievement.portfolio_published', 12],
    ['lifecycle.d1_never_started', 13],
    ['lifecycle.d3_never_started', 13],
    ['lifecycle.d3_started_not_finished', 13],
    ['lifecycle.streak_broken', 13],
    ['lifecycle.d7_never_started', 13],
    ['lifecycle.d14_never_started', 13],
    ['lifecycle.d30_never_started', 13],
    ['lifecycle.d60_quiet', 13],
    ['lifecycle.d90_quiet', 13],
    ['learning.daily_reminder', 14],
    ['lifecycle.lesson_below_70', 15],
    ['lifecycle.capstone_draft', 15],
    ['lifecycle.capstone_changes', 15],
    ['lifecycle.next_module', 15],
    ['lifecycle.certificate_followup', 15],
    ['nudge.portfolio_ready', 15],
    ['nudge.fellow_eligible', 15],
    ['learning.weekly_recap', 16],
    ['marketing.campaign', 17],
    ['lifecycle.weekly_digest', 18],
  ])('%s has regular priority %s', (templateKey, priority) => {
    expect(regularPriority(templateKey)).toBe(priority)
    expect(laneFor({ templateKey })).toBe(priority === null ? 'transactional' : 'marketing')
  })

  it('a broadcast waits when only Resend has a key, and everything runs when no provider has one', () => {
    expect(usableLaneProviders('marketing', (p) => p === 'resend', 17)).toEqual([])
    expect(usableLaneProviders('marketing', (p) => p === 'resend', 12)).toEqual([{ provider: 'resend', limit: 70 }])
    expect(usableLaneProviders('marketing', () => false, 17)).toEqual([{ provider: 'brevo', limit: 280 }])
  })

  it('a broadcast is priority 17 whatever its template', () => {
    expect(regularPriority('learning.weekly_recap', 'b1')).toBe(17)
  })

  it('any broadcast or bulk-priority row is marketing, but auth never is', () => {
    expect(laneFor({ templateKey: 'onboarding.welcome', broadcastId: 'b1' })).toBe('marketing')
    expect(laneFor({ templateKey: 'onboarding.welcome', priority: 10 })).toBe('marketing')
    expect(laneFor({ templateKey: 'auth.verify_email', broadcastId: 'b1', priority: 10 })).toBe('transactional')
  })

  it('transactional tries Resend then Brevo; regular mail stops at 280 Brevo and 70 Resend', () => {
    for (const k of ENV_KEYS) delete process.env[k]
    expect(laneProviders('transactional')).toEqual([
      { provider: 'resend', limit: 100 },
      { provider: 'brevo', limit: 300 },
    ])
    expect(laneProviders('marketing', 12)).toEqual([
      { provider: 'brevo', limit: 280 },
      { provider: 'resend', limit: 70 },
    ])
    expect(laneProviders('marketing', 17)).toEqual([{ provider: 'brevo', limit: 280 }])
    expect(laneProviders('marketing', 18)).toEqual([{ provider: 'brevo', limit: 280 }])
    process.env.RESEND_TRANSACTIONAL_RESERVE = '100'
    expect(laneProviders('marketing')).toEqual([{ provider: 'brevo', limit: 280 }])
  })

  it('rolls marketing over to just after the next 00:00 UTC', () => {
    const now = new Date('2026-11-29T22:00:00Z')
    const ms = msUntilNextUtcDay(now, 0)
    expect(new Date(now.getTime() + ms).toISOString()).toBe('2026-11-30T00:00:00.000Z')
    expect(new Date(now.getTime() + msUntilNextRegularDay(now, 0)).toISOString()).toBe('2026-11-30T03:00:00.000Z')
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
    expect(src).toContain('const reservation = await reserveQueueProviderQuota(lane, steps)')
    expect(src).toContain("if (lane === 'marketing') await takeMarketingSlot()")
    expect(src).toContain("{ allowFailover: lane !== 'marketing' && reservation.laneStart }")
    expect(src).toContain('run.marketingStarted >= MARKETING_SENDS_PER_RUN')
    expect(src).toContain("lane === 'marketing' ? msUntilNextRegularDay() : 60 * 60 * 1000")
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
