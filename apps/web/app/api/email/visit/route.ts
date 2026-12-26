import { z } from 'zod'

import { withRoute } from '@/lib/api/with-route'
import { SIGNED_IN_HINT_COOKIE } from '@/lib/auth/session-cookies'
import { isAppHost } from '@/lib/hosts'
import { log } from '@/lib/monitoring/log'
import { isMissingTable } from '@/lib/retention/sweep'
import { getClientIpBucket } from '@/lib/security/client-ip'
import { createServiceRoleClient } from '@/lib/supabase'

export const runtime = 'nodejs'

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

/**
 * POST /api/email/visit
 *
 * A browser opened a link from a queued email (components/email/EmailVisitBeacon.tsx).
 * Always answers 204, so it tells nobody whether the id exists. The first visit wins.
 *
 * Signed in means: the session user is the learner the email went to. The main site has
 * no session, so there the readable hint cookie counts.
 */
export const POST = withRoute(
  {
    actor: { allow: ['learner', 'anonymous'] },
    operation: 'email.visit',
    domain: 'api',
    body: z.object({ id: z.uuid() }).strict(),
    rateLimit: [{ key: ({ request }) => `email_visit:${getClientIpBucket(request)}`, limit: 30, windowMs: 60 * 1000 }],
  },
  async ({ request, actor, body }) => {
    const done = new Response(null, { status: 204 })
    const db = createServiceRoleClient()

    const { data: email } = await db
      .from('email_queue')
      .select('user_id, template_key, status, delivered_at')
      .eq('id', body.id)
      .maybeSingle()
    if (!email?.delivered_at || !['delivered', 'sent'].includes(email.status)) return done
    if (Date.now() - Date.parse(email.delivered_at) > MAX_AGE_MS) return done

    const signedIn =
      actor.kind === 'learner'
        ? actor.userId === email.user_id
        : !isAppHost(request.headers.get('host')) && request.cookies.get(SIGNED_IN_HINT_COOKIE)?.value === '1'
    const signedInAt = signedIn ? new Date().toISOString() : null

    const { error } = await db.from('email_visits').upsert(
      {
        email_queue_id: body.id,
        user_id: email.user_id,
        template_key: email.template_key,
        signed_in_at: signedInAt,
        already_signed_in: signedIn,
      },
      { onConflict: 'email_queue_id', ignoreDuplicates: true }
    )
    if (error) {
      if (!isMissingTable(error)) log.warn('email_visit.write_failed', { code: error.code })
      return done
    }

    // A later visit by the signed-in learner fills the time in; already_signed_in stays as first seen.
    if (signedInAt) {
      await db.from('email_visits').update({ signed_in_at: signedInAt }).eq('email_queue_id', body.id).is('signed_in_at', null)
    }
    return done
  }
)
