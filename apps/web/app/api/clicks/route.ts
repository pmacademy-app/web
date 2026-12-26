/**
 * POST /api/clicks
 *
 * Counts clicks on buttons and links as daily totals per page. No cookie, no visitor id, no user
 * id. Always the same empty answer. The limit is kept in memory for the same reason as
 * /api/page-view: the shared limiter would save the visitor's address.
 */
import { z } from 'zod'

import { withRoute } from '@/lib/api/with-route'
import { normalizeClick } from '@/lib/clicks'
import { evaluateInMemoryRateLimit } from '@/lib/rate-limit'
import { getClientIpBucket } from '@/lib/security/client-ip'
import { createServiceRoleClient } from '@/lib/supabase'

export const POST = withRoute(
  {
    actor: { allow: ['anonymous'] },
    operation: 'clicks',
    summary: 'Unexpected failure counting clicks',
    body: z.object({
      clicks: z.array(
        z.object({
          path: z.string().max(200).startsWith('/'),
          target: z.string().max(200),
          kind: z.enum(['link', 'button']),
        }).strict()
      ).max(25),
    }).strict(),
  },
  async ({ request, body }) => {
    // A busy page sends about 2 batches a minute; many people can share one address.
    const { success } = evaluateInMemoryRateLimit(`clicks_${getClientIpBucket(request)}`, { limit: 60 })
    const clicks = success ? (await Promise.all(body.clicks.map(normalizeClick))).filter((click) => click !== null) : []
    if (clicks.length > 0) {
      const { error } = await createServiceRoleClient().rpc('add_clicks', { p_clicks: clicks })
      if (error) console.warn('[clicks] not counted:', error.code, error.message)
    }
    return new Response(null, { status: 204 })
  }
)
