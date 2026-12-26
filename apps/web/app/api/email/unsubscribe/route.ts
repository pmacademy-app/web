import { NextResponse } from 'next/server'
import { withRoute } from '@/lib/api/with-route'
import { BRAND } from '@/lib/brand'
import { createServiceRoleClient } from '@/lib/supabase'
import { HTML_HEADERS, cleanToken, findUserIdByToken, readPostToken, renderEmailLinkPage } from '@/lib/notifications/email-link-page'
import { log } from '@/lib/monitoring/log'

/**
 * Deliberately open to every actor kind, and deliberately keeps its own catch.
 *
 * The caller is an unsubscribe link in an email client: there is no session to
 * resolve, and the `unsubscribe_token` is the credential. It is not modelled as an
 * actor kind for the same reason the webhooks are not: the secret identifies a
 * preference row, not a person.
 *
 * GET never writes. Mail security scanners fetch every link in a message, so a GET
 * that unsubscribed would opt learners out without them clicking anything. GET only
 * checks the token and renders a confirm page whose button POSTs it back.
 *
 * POST performs the update. It accepts the token from the query string (RFC 8058
 * one-click, where the mail client POSTs `List-Unsubscribe=One-Click` to the URL in
 * the `List-Unsubscribe` header) or from the confirm form's `token` field. The
 * route is excluded from the proxy matcher and exempt from the SEC-12 origin
 * check, so a cross-site one-click POST from a mail provider reaches it.
 *
 * The internal try/catch stays because this route answers a browser with HTML and
 * an API caller with JSON. Letting a fault reach the wrapper would hand a browser a
 * JSON error envelope instead of the styled page.
 */

function wantsJson(request: Request): boolean {
  const format = new URL(request.url).searchParams.get('format')
  return format === 'json' || Boolean(request.headers.get('accept')?.includes('application/json'))
}

async function performUnsubscribe(supabase: ReturnType<typeof createServiceRoleClient>, userId: string): Promise<string | undefined> {
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('email')
    .eq('id', userId)
    .maybeSingle()
  if (userError) throw new Error(`unsubscribe user read failed: ${userError.message}`)

  const email = (userRow as { email?: string } | null)?.email?.trim().toLowerCase()

  type DBUpdateChain = {
    update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => PromiseLike<{ error: { message: string } | null }> }
  }
  const { error: updateError } = await (supabase.from('user_notification_preferences') as unknown as DBUpdateChain)
    .update({
      marketing_email: false,
      marketing_in_app: false,
      learning_email: false,
      achievements_email: false,
      certificates_email: false,
      portfolio_email: false,
      product_updates_email: false,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
  if (updateError) throw new Error(`unsubscribe preference update failed: ${updateError.message}`)

  if (email) {
    type DBUpsertChain = {
      upsert: (data: Record<string, unknown>, opts: { onConflict: string; ignoreDuplicates: boolean }) => PromiseLike<{ error: { message: string } | null }>
    }
    const { error: suppressError } = await (supabase.from('email_suppressions') as unknown as DBUpsertChain).upsert(
      { email, reason: 'user_unsubscribe', suppressed_at: new Date().toISOString() },
      // A bounce or spam complaint already on file keeps its reason: that one is never lifted.
      { onConflict: 'email', ignoreDuplicates: true }
    )
    if (suppressError) throw new Error(`unsubscribe suppression upsert failed: ${suppressError.message}`)
  }

  return email
}

function missingTokenResponse(isJson: boolean): Response {
  if (isJson) {
    return NextResponse.json({ success: false, error: 'Missing unsubscribe token' }, { status: 400 })
  }
  return new NextResponse(
    renderEmailLinkPage({
      title: 'Missing Unsubscribe Token',
      heading: 'Invalid Link',
      message: 'No unsubscribe token was provided in the request.',
      tone: 'error',
    }),
    { status: 400, headers: HTML_HEADERS }
  )
}

function invalidTokenResponse(isJson: boolean): Response {
  if (isJson) {
    return NextResponse.json({ success: false, error: 'Invalid or expired unsubscribe token' }, { status: 404 })
  }
  return new NextResponse(
    renderEmailLinkPage({
      title: 'Invalid Link | ' + BRAND.fullName,
      heading: 'Invalid or Expired Link',
      message: 'This unsubscribe link is invalid or has expired. You can manage your preferences directly from settings.',
      tone: 'error',
    }),
    { status: 404, headers: HTML_HEADERS }
  )
}

function failureResponse(isJson: boolean, err: unknown): Response {
  // The exception is logged, never published (N-3).
  log.exception('email.unsubscribe.failed', err)
  if (isJson) {
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred. Please try again later.' },
      { status: 500 }
    )
  }
  return new NextResponse(
    renderEmailLinkPage({
      title: 'Error | ' + BRAND.fullName,
      heading: 'Unable to Unsubscribe',
      message: 'An unexpected error occurred. Please try again later or manage preferences in your account settings.',
      tone: 'error',
    }),
    { status: 500, headers: HTML_HEADERS }
  )
}

export const GET = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'email.unsubscribe',
    domain: 'email',
    summary: 'Unexpected failure processing an unsubscribe link',
  },
  async ({ request }) => {
    const isJson = wantsJson(request)
    const token = cleanToken(new URL(request.url).searchParams.get('token'))
    if (!token) return missingTokenResponse(isJson)

    try {
      const userId = await findUserIdByToken(createServiceRoleClient(), token)
      if (!userId) return invalidTokenResponse(isJson)

      if (isJson) {
        return NextResponse.json({
          success: true,
          confirmed: false,
          message: 'Send a POST request to this URL to confirm the unsubscribe.',
        })
      }

      return new NextResponse(
        renderEmailLinkPage({
          title: `Unsubscribe | ${BRAND.fullName}`,
          heading: 'Unsubscribe from emails?',
          message: `You will stop receiving non-essential notification emails from ${BRAND.fullName}. Essential security and account emails will still be delivered.`,
          tone: 'confirm',
          confirm: { action: '/api/email/unsubscribe', token, label: 'Unsubscribe' },
        }),
        {
          status: 200,
          headers: { ...HTML_HEADERS, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
        }
      )
    } catch (err) {
      return failureResponse(isJson, err)
    }
  }
)

export const POST = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'email.unsubscribe.confirm',
    domain: 'email',
    summary: 'Unexpected failure confirming an unsubscribe',
  },
  async ({ request }) => {
    const isJson = wantsJson(request)
    const token = await readPostToken(request)
    if (!token) return missingTokenResponse(isJson)

    try {
      const supabase = createServiceRoleClient()
      const userId = await findUserIdByToken(supabase, token)
      if (!userId) return invalidTokenResponse(isJson)

      await performUnsubscribe(supabase, userId)

      // The address is deliberately not echoed. Anyone holding the token (a forwarded
      // email, a mail-scanner prefetch log) could otherwise learn whose it is.
      if (isJson) {
        return NextResponse.json({
          success: true,
          message: 'Successfully unsubscribed from non-essential emails.',
        })
      }

      return new NextResponse(
        renderEmailLinkPage({
          title: `Unsubscribed | ${BRAND.fullName}`,
          heading: 'You have been unsubscribed',
          message: `You will no longer receive non-essential notification emails from ${BRAND.fullName}. Essential security and account updates will still be delivered.`,
          tone: 'success',
        }),
        { status: 200, headers: HTML_HEADERS }
      )
    } catch (err) {
      return failureResponse(isJson, err)
    }
  }
)
