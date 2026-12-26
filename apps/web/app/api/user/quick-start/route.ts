import { NextResponse } from 'next/server'
import { z } from 'zod'

import { requireUserId } from '@/lib/api/actor'
import { RouteError, withRoute } from '@/lib/api/with-route'
import { createServiceRoleClient } from '@/lib/supabase'

export const runtime = 'nodejs'

const TOUR = z.object({
  status: z.enum(['opened', 'skipped', 'finished']),
  step: z.number().int().min(1).max(20),
}).strict()

/** Null when no body was sent: a page loaded before the tour was recorded sends none. */
async function readTour(request: Request): Promise<z.infer<typeof TOUR> | null> {
  const raw = await request.text()
  if (!raw) return null
  try {
    return TOUR.parse(JSON.parse(raw))
  } catch {
    throw new RouteError(400, 'VALIDATION', 'Invalid request body.')
  }
}

/**
 * POST /api/user/quick-start
 *
 * Marks the quick-start tour complete for the calling learner (B13-A).
 *
 * `QuickStartContext` used to do this from the browser with
 * `supabase.auth.updateUser({ data: { quick_start_completed: true } })` followed by
 * `refreshSession()`, both of which require a session held in browser JavaScript. B13-A
 * removes that session, so the write moves to where the credential already is.
 *
 * The flag lives in `user_metadata` rather than a column because that is where
 * `app/(app)/layout.tsx` already reads it from, and changing the storage location would
 * turn a session-model batch into a data migration. `admin.updateUserById` merges the
 * object it is given, so passing only this key leaves any other metadata intact — a
 * detail worth stating, because passing the whole object would let a stale client
 * clobber `full_name`.
 *
 * The optional body says how far the tour got (`users.tour_status`, `tour_step`, `tour_at`);
 * `opened` is recorded once and does not mark the tour complete. The actor alone decides
 * *whose* flag is set. Accepting a `userId` would be an IDOR waiting to
 * happen, so the id comes from `requireUserId(actor)` and from nowhere else.
 */
export const POST = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'user.quick_start.complete',
    domain: 'auth',
    summary: 'Unhandled exception completing the quick start tour',
    // Two calls per tour (opened, then skipped or finished); most are an auth admin update, so it is
    // bounded. 60 per 10 minutes is never reached in real use.
    rateLimit: [
      {
        key: ({ actor }) => (actor.kind === 'learner' ? `quick_start_${actor.userId}` : null),
        limit: 60,
        windowMs: 10 * 60 * 1000,
      },
    ],
  },
  async ({ request, actor }) => {
    const userId = requireUserId(actor)
    const tour = await readTour(request)
    const supabase = createServiceRoleClient()

    if (tour) {
      const write = supabase
        .from('users')
        .update({ tour_status: tour.status, tour_step: tour.step, tour_at: new Date().toISOString() })
        .eq('id', userId)
      // Opening never replaces an answer, and skipping a replay never undoes a finished tour.
      const { error: tourError } = await (tour.status === 'opened'
        ? write.is('tour_status', null)
        : tour.status === 'skipped'
          ? write.or('tour_status.is.null,tour_status.neq.finished')
          : write)
      // The columns may not exist yet; the flag below must still be saved.
      if (tourError) console.warn('[quick-start] tour not recorded:', tourError.code, tourError.message)
      if (tour.status === 'opened') {
        return NextResponse.json({ success: true, quick_start_completed: false }, { status: 200 })
      }
    }

    const { error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { quick_start_completed: true },
    })

    if (error) {
      throw new RouteError(500, 'SERVER_ERROR', 'Could not save your quick start progress.')
    }

    return NextResponse.json({ success: true, quick_start_completed: true }, { status: 200 })
  }
)
