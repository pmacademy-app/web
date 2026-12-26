/**
 * POST /api/v2/lessons/[lessonId]/study
 *
 * Adds active seconds and the furthest point reached for today (UTC). Sent by the lesson page
 * about once a minute and when it is left. For measurement only: nothing the learner sees or
 * unlocks depends on it, so a failed write is logged and answered as success.
 */
import { z } from 'zod'

import { isLessonIdFormat } from '@/lib/academy/lesson-ids'
import { requireUserId } from '@/lib/api/actor'
import { RouteError, withRoute } from '@/lib/api/with-route'
import { getModuleSlugForLessonId } from '@/lib/curriculum-registry'
import { createServiceRoleClient } from '@/lib/supabase'

export const POST = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'v2.lessons.study',
    summary: 'Unexpected failure recording study time',
    body: z.object({
      seconds: z.number().int().min(0).max(300),
      stage: z.number().int().min(0).max(5),
    }).strict(),
    rateLimit: [
      {
        key: ({ actor }) => (actor.kind === 'learner' ? `lesson_study_${actor.userId}` : null),
        limit: 240,
        windowMs: 60 * 60 * 1000,
      },
    ],
  },
  async ({ actor, body, params }) => {
    const lessonId = params.lessonId ?? ''
    if (!isLessonIdFormat(lessonId) || !getModuleSlugForLessonId(lessonId)) {
      throw new RouteError(404, 'NOT_FOUND', 'Lesson not found.')
    }
    const { error } = await createServiceRoleClient().rpc('add_lesson_study', {
      p_user_id: requireUserId(actor),
      p_lesson_id: lessonId,
      p_seconds: body.seconds,
      p_stage: body.stage,
    })
    if (error) console.warn('[lesson-study] not recorded:', error.code, error.message)
    return new Response(null, { status: 204 })
  }
)
