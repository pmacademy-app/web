import { NextResponse } from 'next/server'
import { z } from 'zod'

import { withRoute } from '@/lib/api/with-route'
import { MAX_EXECUTION_MS, runLifecycle } from '@/lib/growth/lifecycle-run'
import { sendOwnerSummary } from '@/lib/growth/owner-summary'
import { withCronHeartbeat } from '@/lib/monitoring/cron-heartbeat'

/**
 * `force=true` bypasses the per-user local send window, matching the daily
 * reminder / weekly recap crons. Only the literal string 'true' has an effect.
 */
const forceQuerySchema = z.object({
  force: z.string().optional(),
  dryRun: z.string().optional(),
  /** Older name for dryRun. */
  nudgeDryRun: z.string().optional(),
})

/**
 * Phase 1.5 — Lifecycle reactivation cron.
 *
 * Sends the owner's daily summary (its own hours), then evaluates every user against the
 * lifecycle sequences and the proof nudges; that logic lives in `runLifecycle`
 * (lib/growth/lifecycle-run.ts). `dryRun=true` only counts: no summary, no cursor, no heartbeat.
 *
 * Runs hourly (pg_cron primary once approved, GitHub Actions '30 * * * *' fallback). Each
 * learner is due from their preferred local hour until 22:00 local (ENG-01), so a missed run
 * is caught by the next one; the idempotency keys keep it to one email per sequence episode.
 */
// Vercel Hobby allows up to 60 s. Without this the default is much lower, and a
// run cut off mid-batch leaves claimed rows half done.
export const maxDuration = 60

const OWNER_SUMMARY_MS = 15_000

export const POST = withRoute(
  {
    actor: { allow: ['cron'] },
    operation: 'cron.lifecycle',
    domain: 'cron',
    summary: 'Unhandled exception in /api/cron/lifecycle',
    query: forceQuerySchema,
    onDenied: async () => {
      const { logSystemError } = await import('@/lib/monitoring/logger')
      await logSystemError({
        severity: 'warning',
        category: 'cron',
        operation: 'cron_lifecycle_auth',
        message: 'Unauthorized cron request: CRON_SECRET required on /api/cron/lifecycle',
      })
    },
  },
  async ({ query }) => {
    // Growth R5 B6/B7: a dry run counts who would get a lifecycle email or a proof nudge, and
    // writes nothing at all. Counts cover learners in their delivery hour this run (add
    // force=true to count everyone; still nothing is written).
    const dryRun = query.dryRun === 'true' || query.nudgeDryRun === 'true'
    const handle = async () => {
      const now = new Date()
      const deadlineMs = Date.now() + MAX_EXECUTION_MS
      let ownerSummary: string | undefined
      if (!dryRun) {
        try {
          // Its own share of the run, so a slow summary never costs the learners theirs.
          const summary = await sendOwnerSummary({ now, deadlineMs: Date.now() + OWNER_SUMMARY_MS })
          ownerSummary = summary.status
          if (summary.status === 'failed') {
            const { logSystemError } = await import('@/lib/monitoring/logger')
            await logSystemError({
              severity: 'error',
              category: 'cron',
              operation: 'cron_lifecycle_owner_summary',
              message: `The daily summary was not sent: ${summary.reason ?? 'unknown'}`,
            })
          }
        } catch (err) {
          ownerSummary = 'failed'
          console.warn('[cron/lifecycle] Owner summary failed:', err)
        }
      }

      const run = await runLifecycle({ source: 'cron', dryRun, force: query.force === 'true', now, deadlineMs })

      if (run.paused) {
        return NextResponse.json({
          success: true,
          message: 'Lifecycle sequences suppressed by Global Pause',
          isGlobalPause: true,
          lifecycleQueued: 0,
        })
      }

      return NextResponse.json({
        success: true,
        timestamp: new Date().toISOString(),
        lifecycleQueued: run.lifecycleQueued,
        queuedBySequence: run.queuedBySequence,
        heldOut: run.heldOut,
        skippedTimezone: run.skippedTimezone,
        skippedNoSegment: run.skippedNoSegment,
        skippedAlreadyQueued: run.skippedAlreadyQueued,
        skippedFrequencyCapped: run.skippedFrequencyCapped,
        skippedUnreachable: run.skippedUnreachable,
        switchedOff: run.switchedOff,
        complete: run.complete,
        ownerSummary,
        pagesSkipped: run.pagesSkipped,
        dryRun: run.dryRun,
        proofNudges: {
          dryRun: run.dryRun,
          sent: run.proofNudges.sent,
          heldOut: run.proofNudges.heldOut,
          pagesSkipped: run.proofNudges.pagesSkipped,
        },
      })
    }
    return dryRun ? handle() : withCronHeartbeat('lifecycle', handle)
  }
)
