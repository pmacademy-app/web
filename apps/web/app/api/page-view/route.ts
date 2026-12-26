/**
 * POST /api/page-view
 *
 * Counts one view of a public page. No cookie, no visitor id, no address stored: only a daily
 * count per page and source. Always the same empty answer. The limit is kept in memory because the
 * shared limiter would save the visitor's address.
 */
import { z } from 'zod'

import { withRoute } from '@/lib/api/with-route'
import { countedPage, viewSource } from '@/lib/page-views'
import { evaluateInMemoryRateLimit } from '@/lib/rate-limit'
import { getClientIpBucket } from '@/lib/security/client-ip'
import { createServiceRoleClient } from '@/lib/supabase'

export const POST = withRoute(
  {
    actor: { allow: ['anonymous'] },
    operation: 'page_view',
    summary: 'Unexpected failure counting a page view',
    body: z.object({
      path: z.string().max(200).startsWith('/'),
      referrerHost: z.string().max(200),
      utmSource: z.string().max(64),
    }).strict(),
  },
  async ({ request, body }) => {
    const { success } = evaluateInMemoryRateLimit(`page_view_${getClientIpBucket(request)}`, { limit: 60 })
    const path = success ? await countedPage(body.path) : null
    if (path) {
      const { source, landing } = viewSource(body.referrerHost, body.utmSource)
      const { error } = await createServiceRoleClient().rpc('add_page_view', {
        p_path: path,
        p_source: source,
        p_landing: landing,
      })
      if (error) console.warn('[page-view] not counted:', error.code, error.message)
    }
    return new Response(null, { status: 204 })
  }
)
