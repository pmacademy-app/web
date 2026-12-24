import { NextResponse } from 'next/server'

import { getCapstoneDefinition } from '@/config/capstones'
import { requireUserId } from '@/lib/api/actor'
import { RouteError, withRoute } from '@/lib/api/with-route'
import { getLearnerDbForRequest } from '@/lib/auth'
import { getLatestReviewAction, resolveBriefVersion } from '@/lib/capstones/capstones'
import { loadCapstoneSubmission } from '@/lib/capstones/capstones-db'

export const GET = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'capstones.module.read',
    summary: 'Unexpected failure fetching capstone details',
  },
  async ({ request, actor, params }) => {
    const moduleSlug = params.module

    // The slug check now runs after authentication rather than before it. The
    // wrapper resolves the actor first by design, which also stops an unauthenticated
    // caller from enumerating valid module slugs off the 404/401 split.
    if (!getCapstoneDefinition(moduleSlug)) {
      throw new RouteError(404, 'NOT_FOUND', 'Invalid module capstone slug.')
    }

    const userId = requireUserId(actor)
    const supabase = await getLearnerDbForRequest(request)
    const [result, userProfileRes] = await Promise.all([
      loadCapstoneSubmission(supabase, userId, moduleSlug),
      supabase
        .from('users')
        .select('username, is_portfolio_public')
        .eq('id', userId)
        .maybeSingle(),
    ])

    const userProfile = {
      username: userProfileRes.data?.username || '',
      isPortfolioPublic: userProfileRes.data?.is_portfolio_public ?? true,
    }

    const briefVersion = resolveBriefVersion(moduleSlug, result.submission)
    // A draft that is still only the old template starts again on the current one.
    const untouched = result.submission && briefVersion !== (result.submission.brief_version ?? 1)
    const definition = getCapstoneDefinition(moduleSlug, briefVersion)

    return NextResponse.json({
      success: true,
      // The workspace keys its local draft backup on this (CQ-08). It is the caller's own id.
      userId,
      definition,
      briefVersion,
      submission:
        result.submission && untouched
          ? { ...result.submission, brief_version: briefVersion, content: definition?.starterTemplate ?? '' }
          : result.submission,
      // Whether it was approved. `is_public` does not say: a learner can keep an approved one private.
      reviewAction:
        result.submission?.status === 'reviewed' ? getLatestReviewAction(result.submission) : null,
      reflection: result.reflection,
      status: result.status,
      // Phase 7 (7.1): progress toward eligibility so the workspace can render an honest, locked
      // *preview* for non-eligible learners instead of a bare wall. These are display values only —
      // the submit/draft endpoints re-derive and enforce the gate server-side.
      lessonsCompleted: result.lessonsCompleted,
      totalLessons: result.totalLessons,
      requiredLessons: result.requiredLessons,
      userProfile,
    })
  }
)
