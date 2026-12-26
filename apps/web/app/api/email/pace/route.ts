import { NextResponse } from 'next/server'
import { withRoute } from '@/lib/api/with-route'
import { BRAND } from '@/lib/brand'
import { log } from '@/lib/monitoring/log'
import {
  HTML_HEADERS,
  cleanToken,
  findUserIdByToken,
  readPostToken,
  renderEmailLinkPage,
} from '@/lib/notifications/email-link-page'
import { isMissingTable } from '@/lib/retention/sweep'
import { createServiceRoleClient } from '@/lib/supabase'

/**
 * How often the weekly email comes: the links in "Should we keep writing?". The same rules as
 * unsubscribe: no session, the token is the credential, GET only shows a button (mail scanners
 * follow links) and POST saves. It changes nothing but `email_rotation`.
 */

const CHOICES = {
  weekly: { ask: 'Keep sending the weekly email?', button: 'Keep it weekly', saved: 'You will get the weekly email once a week.' },
  fewer: { ask: 'Send the weekly email less often?', button: 'Send one every 3 weeks', saved: 'You will get the weekly email once every 3 weeks.' },
  stopped: { ask: 'Stop the weekly email?', button: 'Stop the weekly email', saved: 'You will not get the weekly email any more.' },
} as const

type Pace = keyof typeof CHOICES

const UNCHANGED = 'Your other emails are not changed.'
const PRIVATE_HEADERS = { ...HTML_HEADERS, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }

function paceOf(request: Request): Pace | null {
  const value = cleanToken(new URL(request.url).searchParams.get('pace'))
  return value && Object.hasOwn(CHOICES, value) ? (value as Pace) : null
}

function page(status: number, heading: string, message: string, confirm?: { action: string; token: string; label: string }) {
  const tone = confirm ? 'confirm' : status === 200 ? 'success' : 'error'
  return new NextResponse(renderEmailLinkPage({ title: `Weekly email | ${BRAND.fullName}`, heading, message, tone, confirm }), {
    status,
    headers: PRIVATE_HEADERS,
  })
}

const badLink = (status: number) =>
  page(status, 'This link does not work', 'Use Email settings to choose which emails you get.')

const couldNotSave = () =>
  page(503, 'We could not save that', 'Nothing was changed. Use Email settings to choose which emails you get.')

export const GET = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'email.pace',
    domain: 'email',
    summary: 'Unexpected failure opening an email pace link',
  },
  async ({ request }) => {
    const token = cleanToken(new URL(request.url).searchParams.get('token'))
    const pace = paceOf(request)
    if (!token || !pace) return badLink(400)
    try {
      if (!(await findUserIdByToken(createServiceRoleClient(), token))) return badLink(404)
    } catch (error) {
      log.exception('email.pace.failed', error)
      return couldNotSave()
    }
    return page(200, CHOICES[pace].ask, UNCHANGED, {
      action: `/api/email/pace?pace=${pace}`,
      token,
      label: CHOICES[pace].button,
    })
  }
)

export const POST = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'email.pace.confirm',
    domain: 'email',
    summary: 'Unexpected failure saving an email pace',
  },
  async ({ request }) => {
    const token = await readPostToken(request)
    const pace = paceOf(request)
    if (!token || !pace) return badLink(400)
    try {
      const supabase = createServiceRoleClient()
      const userId = await findUserIdByToken(supabase, token)
      if (!userId) return badLink(404)
      // An answer is an answer: the count of unanswered emails starts again.
      const { error } = await supabase
        .from('email_rotation')
        .upsert({ user_id: userId, pace, unanswered: 0, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) {
        if (!isMissingTable(error)) log.exception('email.pace.failed', error)
        return couldNotSave()
      }
    } catch (error) {
      log.exception('email.pace.failed', error)
      return couldNotSave()
    }
    return page(200, 'Saved', `${CHOICES[pace].saved} ${UNCHANGED}`)
  }
)
