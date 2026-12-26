/**
 * @vitest-environment jsdom
 */
/** App audit 2026-12: what the settings tabs show. */
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const query = vi.fn()
const apiPatch = vi.fn()
const apiPost = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/settings',
}))
vi.mock('@/lib/api/hooks', () => ({ useApiQuery: () => query(), mutate: vi.fn() }))
vi.mock('@/lib/api/client', () => ({ apiPost: (...a: unknown[]) => apiPost(...a), apiPatch: (...a: unknown[]) => apiPatch(...a) }))
vi.mock('@/lib/analytics', () => ({ trackPortfolioLayoutUpdated: vi.fn(), trackPortfolioFeaturedCapstoneSet: vi.fn() }))
vi.mock('@/lib/events/client-event-bus', () => ({ showClientToast: vi.fn() }))
vi.mock('@/components/settings/FellowRequestCard', () => ({ FellowRequestCard: () => null }))
vi.mock('@/components/quick-start/QuickStartContext', () => ({ useQuickStart: () => ({ openQuickStart: vi.fn() }) }))
vi.mock('@/components/profile/AvatarUpload', () => ({ AvatarUpload: () => null }))

import { DangerZoneTab } from '@/components/settings/DangerZoneTab'
import { NotificationPreferencesTab } from '@/components/notifications/NotificationPreferencesTab'
import { ProfileSettingsTab } from '@/components/settings/ProfileSettingsTab'
import { PortfolioSettingsForm } from '@/components/settings/PortfolioSettingsForm'

let root: Root | null = null
let el: HTMLDivElement

function render(node: React.ReactElement) {
  el = document.createElement('div')
  document.body.appendChild(el)
  root = createRoot(el)
  act(() => root!.render(node))
}

const click = async (target: Element) => {
  await act(async () => {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

const buttonNamed = (name: string) =>
  Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim().includes(name))!

afterEach(() => {
  act(() => root?.unmount())
  el?.remove()
  root = null
})

describe('Danger Zone', () => {
  it('lists the curriculum modules and offers no Skill Radar reset', () => {
    query.mockReturnValue({ data: { hasPassword: true } })
    render(<DangerZoneTab />)

    const values = Array.from(el.querySelectorAll('option')).map((o) => o.value)
    expect(values).toEqual(['all', 'foundations', 'discovery', 'design', 'execution', 'growth', 'leadership', 'technical', 'strategy', 'capstone'])
    expect(el.textContent).not.toContain('Skill Radar Scores')
  })
})

describe('Notification settings', () => {
  const data = {
    success: true,
    email_blocked: 'unsubscribed',
    preferences: { email_enabled: true, in_app_enabled: true, learning_email: false, achievements_email: false, marketing_email: false },
  }

  it('says the learner unsubscribed, has no security switch and sends only the change', async () => {
    query.mockReturnValue({ data, isLoading: false, mutate: vi.fn() })
    apiPatch.mockResolvedValue({ ok: true, data: { success: true } })
    render(<NotificationPreferencesTab />)

    expect(el.textContent).toContain('You unsubscribed from our emails')
    expect(el.textContent).toContain('Sign-in, password and email change messages are always sent.')
    expect(el.textContent).not.toContain('Security & Account')
    expect(el.textContent).not.toContain('Product Updates')

    const achievements = Array.from(el.querySelectorAll('h4')).find((h) => h.textContent === 'Achievements & Badges')!
    const email = achievements.parentElement!.parentElement!.querySelectorAll('input')[1]
    await click(email)
    await click(buttonNamed('Save Preferences'))

    expect(apiPatch.mock.calls[0][1]).toEqual({ achievements_email: true, certificates_email: true, portfolio_email: true })
  })
})

describe('Portfolio settings without a saved username', () => {
  it('shows a claim step and no link, and does not prefill the username', async () => {
    query.mockReturnValue({
      data: { settings: { username: '', suggestedUsername: 'adalovelace', name: 'Ada', isPortfolioPublic: true }, submittedCapstones: [] },
      isLoading: false,
      mutate: vi.fn(),
    })
    render(<PortfolioSettingsForm />)

    const input = el.querySelector('#setting-username') as HTMLInputElement
    expect(input.value).toBe('')
    expect(el.textContent).toContain('Claim your link')
    expect(el.querySelector('a[href^="/p/"], a[href^="/api/og/"]')).toBeNull()

    await click(buttonNamed('Use "adalovelace"'))
    expect(input.value).toBe('adalovelace')
    expect(el.querySelector('a[href^="/p/"]')).toBeNull()
  })
})

describe('Learners page switch', () => {
  const load = (settings: Record<string, unknown>) =>
    query.mockReturnValue({
      data: { settings: { username: 'ada', name: 'Ada', isPortfolioPublic: true, ...settings }, submittedCapstones: [] },
      isLoading: false,
      mutate: vi.fn(),
    })
  const toggle = () => el.querySelector('#setting-directory-toggle') as HTMLInputElement | null

  it('shows the saved choice and turns off on click', async () => {
    load({ showInDirectory: true })
    render(<PortfolioSettingsForm />)
    expect(toggle()!.checked).toBe(true)
    await click(toggle()!)
    expect(toggle()!.checked).toBe(false)
  })

  it('is off for a new account', () => {
    load({ showInDirectory: false })
    render(<PortfolioSettingsForm />)
    expect(toggle()!.checked).toBe(false)
  })

  it('is hidden while the database has no such setting', () => {
    load({})
    render(<PortfolioSettingsForm />)
    expect(toggle()).toBeNull()
  })
})

describe('An old link that is not a valid address', () => {
  it('does not stop the learners page switch from saving', async () => {
    apiPost.mockReset().mockResolvedValue({ ok: true, data: { success: true } })
    query.mockReturnValue({
      data: {
        settings: { username: 'ada', name: 'Ada', isPortfolioPublic: true, showInDirectory: true, linkedinUrl: 'www.linkedin.com/in/ada' },
        submittedCapstones: [],
      },
      isLoading: false,
      mutate: vi.fn(),
    })
    render(<PortfolioSettingsForm />)
    await click(el.querySelector('#setting-directory-toggle')!)
    await click(buttonNamed('Save Portfolio Settings'))
    expect(apiPost.mock.calls[0]?.[1]).toMatchObject({ showInDirectory: false })
  })

  it('is not sent by the Profile tab when it was not edited', async () => {
    apiPost.mockReset().mockResolvedValue({ ok: true, data: { success: true } })
    query.mockReturnValue({
      data: { profile: { name: 'Ada', bio: '', avatar_url: null, linkedin_url: null, github_url: 'ada@example.com', website_url: null } },
      isLoading: false,
      mutate: vi.fn(),
    })
    render(<ProfileSettingsTab />)
    const bio = el.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(bio, 'Learning PM')
      bio.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click(buttonNamed('Save Profile'))
    expect(apiPost.mock.calls[0]?.[1]).toMatchObject({ bio: 'Learning PM', github_url: undefined })
  })
})
