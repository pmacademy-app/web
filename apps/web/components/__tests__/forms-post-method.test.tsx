/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'

import LoginForm from '@/app/(auth)/login/LoginForm'
import SignupForm from '@/app/(auth)/signup/SignupForm'
import ResetPasswordPage from '@/app/(auth)/reset-password/page'
import { ContactForm } from '@/components/contact/ContactForm'
import { ConfirmDestructiveAction } from '@/components/settings/ConfirmDestructiveAction'
import { SecuritySettingsTab } from '@/components/settings/SecuritySettingsTab'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * A form that is sent before React handles it goes out as the HTML says. Without a method that is
 * a GET, which puts the password in the address bar, the browser history and the server logs.
 */
const search = vi.hoisted(() => ({ params: new URLSearchParams('') }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => search.params,
  usePathname: () => '/',
}))
vi.mock('@/components/auth/TurnstileWidget', () => ({ TurnstileWidget: () => null }))
vi.mock('@/lib/supabase', () => ({ createBrowserSupabaseClient: vi.fn() }))
vi.mock('@/app/(auth)/reset-password/actions', () => ({ updatePasswordAction: vi.fn() }))
vi.mock('@/lib/api/hooks', () => ({
  useApiQuery: () => ({ data: undefined, isLoading: false, mutate: vi.fn(), error: undefined }),
}))
vi.mock('@/lib/api/client', () => ({
  apiGet: async () => ({ ok: false, error: { message: '' } }),
  apiPost: vi.fn(),
}))

const login = <LoginForm next={null} errorParam={null} verified={false} resetSuccess={false} />
const formsIn = (root: ParentNode) => [...root.querySelectorAll('form')]
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')
const submitButton = (root: ParentNode) => root.querySelector<HTMLButtonElement>('form button[type="submit"]')!

let container: HTMLDivElement
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  search.params = new URLSearchParams('')
})
afterEach(() => container.remove())

describe('the HTML of a form with a password or an email address says POST', () => {
  it.each<[string, React.ReactElement, string, number]>([
    ['login', login, '', 1],
    ['sign-up', <SignupForm key="signup" />, '', 1],
    ['asking for a reset link', <ResetPasswordPage key="reset" />, '', 1],
    ['a new password', <ResetPasswordPage key="update" />, 'mode=update', 1],
    ['a new email address and a password change in the settings', <SecuritySettingsTab key="security" />, '', 2],
    ['contact', <ContactForm key="contact" />, '', 1],
  ])('%s', (_label, element, query, count) => {
    search.params = new URLSearchParams(query)

    const forms = formsIn(parse(renderToString(element)))

    expect(forms.map((form) => form.getAttribute('method'))).toEqual(Array(count).fill('post'))
  })

  it('confirming a deletion, which only opens in the browser', () => {
    const root = createRoot(container)
    act(() =>
      root.render(
        <ConfirmDestructiveAction
          isOpen
          title="Delete account"
          description="This cannot be undone."
          plainLanguageLossSummary="Everything is removed."
          confirmationKeyword="DELETE"
          confirmButtonText="Delete"
          onConfirm={async () => {}}
          onClose={() => {}}
        />
      )
    )

    expect(formsIn(document).map((form) => form.getAttribute('method'))).toEqual(['post'])
    act(() => root.unmount())
  })
})

describe('the button that sends a password waits for React', () => {
  it.each<[string, React.ReactElement, string]>([
    ['login', login, ''],
    ['sign-up', <SignupForm key="signup" />, ''],
    ['a new password', <ResetPasswordPage key="update" />, 'mode=update'],
  ])('%s: off in the HTML without looking different, on once the page works', async (_label, element, query) => {
    search.params = new URLSearchParams(query)
    container.innerHTML = renderToString(element)

    expect(submitButton(container).disabled).toBe(true)
    expect(submitButton(container).className).toContain('disabled:opacity-100')
    expect(submitButton(container).className).not.toContain('disabled:opacity-50')

    const root = await act(async () => hydrateRoot(container, element))

    expect(submitButton(container).disabled).toBe(false)
    expect(submitButton(container).className).toContain('disabled:opacity-50')
    act(() => root.unmount())
  })
})
