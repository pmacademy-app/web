/**
 * App audit 2026-12: settings bugs (resets, profile photo, email change, unsubscribe, portfolio link).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase'
import { SupabaseFake } from './helpers/supabase-fake'

const fake = new SupabaseFake()
const verifyOtp = vi.fn()
Object.assign(fake.auth, { verifyOtp })

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  createServiceRoleClient: () => fake,
}))
vi.mock('@/lib/auth', () => ({
  getAuthenticatedUserFromRequest: vi.fn(async () => ({ id: 'usr_1', email: 'old@example.com' })),
  getLearnerDbForRequest: vi.fn(async () => fake),
  ensureUserProfile: vi.fn(async () => null),
}))
vi.mock('@/lib/portfolio/portfolio-revalidate', () => ({ revalidatePublicPortfolioForUser: vi.fn() }))
vi.mock('@/lib/leaderboard/leaderboard-db', () => ({ invalidateLeaderboardCache: vi.fn() }))
vi.mock('@/emails', () => ({
  renderEmailTemplate: vi.fn(async (_key: string, vars: { verificationUrl?: string }) => ({
    subject: 's',
    html: vars.verificationUrl ?? '',
    text: 't',
  })),
}))
const sendGovernedEmail = vi.fn()
vi.mock('@/lib/email-governance', () => ({ sendGovernedEmail: (...a: unknown[]) => sendGovernedEmail(...a) }))

import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { resetProgress } from '@/lib/settings/settings-service'
import { POST as profilePOST } from '@/app/api/settings/profile/route'
import { POST as hookPOST } from '@/app/api/auth/send-email-hook/route'
import { GET as callbackGET } from '@/app/api/auth/callback/route'
import { POST as unsubscribePOST } from '@/app/api/email/unsubscribe/route'
import { GET as prefsGET, PATCH as prefsPATCH } from '@/app/api/settings/notifications/route'
import { getPortfolioSettings } from '@/lib/portfolio/portfolio-db'
import { calculatePortfolioReadiness, portfolioReadinessInputFromUserRow } from '@/lib/portfolio/portfolio-readiness'
import { verifyCertificate } from '@/lib/certificates/certificates-db'

const [LESSON] = getLessonIdsForModule('foundations')
const client = fake as unknown as SupabaseClient<Database>
const rows = (table: string) => fake.getTableRows(table)

const json = (url: string, body: unknown, method = 'POST') =>
  new NextRequest(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

beforeEach(() => {
  fake.clearAll()
  verifyOtp.mockReset()
  sendGovernedEmail.mockReset().mockResolvedValue({ sent: true, id: 'm1' })
})

describe('resets keep a learner\'s own work', () => {
  beforeEach(() => {
    const keys = ['first_lesson', 'first_capstone', 'streak_7']
    fake.seed('badges', keys.map((key) => ({ id: `b-${key}`, key })))
    fake.seed('user_badges', keys.map((key) => ({ user_id: 'usr_1', badge_id: `b-${key}` })))
    fake.seed('user_lesson_progress', [{ user_id: 'usr_1', lesson_id: LESSON, status: 'completed' }])
    fake.seed('capstone_submissions', [{ user_id: 'usr_1', module_slug: 'foundations', status: 'submitted' }])
    fake.seed('reflections', [
      { user_id: 'usr_1', lesson_id: LESSON },
      { user_id: 'usr_1', lesson_id: 'capstone-foundations' },
    ])
    fake.seed('user_flashcard_srs', [{ user_id: 'usr_1', lesson_id: LESSON }])
  })

  it.each(['all', 'foundations'])('reset "%s" keeps capstones, reflections, flashcards and capstone badges', async (scope) => {
    await resetProgress(client, 'usr_1', scope)

    expect(rows('capstone_submissions')).toHaveLength(1)
    expect(rows('reflections')).toHaveLength(2)
    expect(rows('user_flashcard_srs')).toHaveLength(1)
    expect(rows('user_badges').map((r) => r.badge_id)).toEqual(['b-first_capstone', 'b-streak_7'])
  })
})

describe('saving the profile', () => {
  beforeEach(() => fake.seed('users', [{ id: 'usr_1', name: 'A', avatar_url: 'https://x/a.png' }]))

  it('leaves the photo alone when the field is missing', async () => {
    const res = await profilePOST(json('https://prodily.app/api/settings/profile', { name: 'B' }))
    expect(res.status).toBe(200)
    expect(rows('users')[0]).toMatchObject({ name: 'B', avatar_url: 'https://x/a.png' })
  })

  it('still removes it when asked to', async () => {
    await profilePOST(json('https://prodily.app/api/settings/profile', { name: 'B', avatar_url: '' }))
    expect(rows('users')[0].avatar_url).toBeNull()
  })
})

describe('email change mails', () => {
  const hook = (email_data: Record<string, unknown>) =>
    hookPOST(
      json('https://prodily.app/api/auth/send-email-hook', {
        user: { id: 'usr_1', email: 'old@example.com', new_email: 'new@example.com' },
        email_data: { email_action_type: 'email_change', ...email_data },
      })
    )
  const sends = () => sendGovernedEmail.mock.calls.map(([m]) => [m.to, new URL(m.html).searchParams.get('token_hash')])

  beforeEach(() => vi.stubEnv('SEND_EMAIL_HOOK_SECRET', ''))

  it('with double confirm, sends each address its own hash', async () => {
    const res = await hook({ token_hash_new: 'for_current', token_hash: 'for_new' })
    expect(res.status).toBe(200)
    expect(sends()).toEqual([
      ['old@example.com', 'for_current'],
      ['new@example.com', 'for_new'],
    ])
  })

  it.each(['token_hash', 'token_hash_new'])('with only %s, mails the new address', async (field) => {
    await hook({ [field]: 'only' })
    expect(sends()).toEqual([['new@example.com', 'only']])
  })

  it('reports failure when the second mail fails', async () => {
    sendGovernedEmail.mockResolvedValueOnce({ sent: true }).mockResolvedValueOnce({ sent: false, statusCode: 500 })
    const res = await hook({ token_hash_new: 'a', token_hash: 'b' })
    expect(res.status).toBeGreaterThanOrEqual(400)
  })

  it('still sends the second mail when the first was already dispatched', async () => {
    sendGovernedEmail.mockResolvedValueOnce({ sent: false, blocked: 'duplicate' })
    const res = await hook({ token_hash_new: 'a', token_hash: 'b' })
    expect(res.status).toBe(200)
    expect(sendGovernedEmail).toHaveBeenCalledTimes(2)
  })
})

describe('first of two email change confirmations', () => {
  it('says the change is not finished and writes nothing', async () => {
    // supabase-js returns a null user for GoTrue's { msg, code } reply.
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: null })
    const res = await callbackGET(
      new NextRequest('https://prodily.app/api/auth/callback?token_hash=h&type=email_change')
    )
    expect(res.headers.get('location')).toContain('/email-verified?status=pending')
  })
})

describe('unsubscribe and turning email back on', () => {
  const TOKEN = 't-1'
  const unsubscribe = () =>
    unsubscribePOST(new NextRequest(`https://prodily.app/api/email/unsubscribe?token=${TOKEN}&format=json`, { method: 'POST' }))
  const patch = (body: unknown) => prefsPATCH(json('https://prodily.app/api/settings/notifications', body, 'PATCH'))
  const read = async () =>
    (await prefsGET(new NextRequest('https://prodily.app/api/settings/notifications'))).json()

  beforeEach(() => {
    fake.seed('users', [{ id: 'usr_1', email: 'old@example.com', timezone: 'UTC' }])
    fake.seed('user_notification_preferences', [
      { user_id: 'usr_1', unsubscribe_token: TOKEN, all_email: true, learning_email: true, achievements_email: true, certificates_email: true, portfolio_email: true, marketing_email: true },
    ])
    fake.seed('email_suppressions', [])
  })

  it('shows every optional category as off after an unsubscribe', async () => {
    await unsubscribe()
    const data = await read()
    expect(data.email_blocked).toBe('unsubscribed')
    expect(data.preferences).toMatchObject({ learning_email: false, achievements_email: false, marketing_email: false })
  })

  it('lifts the learner\'s own unsubscribe for what they turn on, and only that', async () => {
    await unsubscribe()
    expect((await patch({ learning_email: true })).status).toBe(200)

    expect(rows('email_suppressions')).toHaveLength(0)
    expect(rows('user_notification_preferences')[0]).toMatchObject({
      learning_email: true,
      achievements_email: false,
      certificates_email: false,
      portfolio_email: false,
      marketing_email: false,
    })
  })

  it('keeps the unsubscribe when nothing is turned on', async () => {
    await unsubscribe()
    await patch({ preferred_reminder_hour: 8, learning_email: false })
    expect(rows('email_suppressions')).toHaveLength(1)
  })

  it.each(['hard_bounce', 'spam_complaint'])('never lifts a %s, even after an unsubscribe', async (reason) => {
    fake.seed('email_suppressions', [{ email: 'old@example.com', reason }])
    await unsubscribe()
    await patch({ learning_email: true })

    expect(rows('email_suppressions').map((r) => r.reason)).toEqual([reason])
    expect((await read()).email_blocked).toBe('undeliverable')
  })
})

describe('portfolio link without a saved username', () => {
  const user = { id: 'usr_12345678', username: null, name: 'Ada Lovelace', is_portfolio_public: true, bio: null, avatar_url: null, linkedin_url: null, github_url: null, website_url: null }

  it('offers the derived handle as a suggestion, not as the username', async () => {
    fake.seed('users', [user])
    const settings = await getPortfolioSettings(client, user.id)
    expect(settings).toMatchObject({ username: '', suggestedUsername: 'adalovelace' })
  })

  it('does not count the link as done', () => {
    const readiness = calculatePortfolioReadiness(portfolioReadinessInputFromUserRow(user, user.id, 1))
    expect(readiness.items.find((i) => i.id === 'username')?.isComplete).toBe(false)
  })

  it('gives a certificate no portfolio link', async () => {
    fake.seed('users', [user])
    fake.seed('certificates', [{ id: 'c1', certificate_code: 'PMA-1', user_id: user.id, total_xp: 0 }])
    const cert = await verifyCertificate(client, 'PMA-1', 'https://prodily.app')
    expect(cert).toMatchObject({ username: '', portfolioUrl: '' })
  })
})
