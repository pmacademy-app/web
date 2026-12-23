-- Validation for 20261223000001: backfill of the "First Step" badge (ISSUE-23).
--
-- Read-only. Run query 1 and query 2 BEFORE the backfill, and queries 1 and 3 AFTER it.
-- Run in the Supabase SQL editor as postgres.

-- Query 1. Who qualifies, who holds the badge, who is missing it.
-- Before: missing is the number of rows the backfill will insert (about 108 on 2026-12-23).
-- After: missing is 0.
WITH eligible AS (
  SELECT DISTINCT user_id
  FROM public.user_lesson_progress
  WHERE status = 'completed' AND user_id IS NOT NULL
),
holders AS (
  SELECT ub.user_id
  FROM public.user_badges ub
  JOIN public.badges b ON b.id = ub.badge_id
  WHERE b.key = 'first_lesson'
)
SELECT
  (SELECT count(*) FROM eligible) AS eligible,
  (SELECT count(*) FROM holders) AS holders,
  (SELECT count(*) FROM eligible e WHERE NOT EXISTS (SELECT 1 FROM holders h WHERE h.user_id = e.user_id)) AS missing,
  (SELECT count(*) FROM holders h WHERE NOT EXISTS (SELECT 1 FROM eligible e WHERE e.user_id = h.user_id)) AS holders_without_a_lesson;

-- Query 2. Confirms the cause: before the fix, only a capstone submission awarded badges, so
-- every current holder should have capstone XP. holders_without_capstone_xp above 0 means some
-- rows came from elsewhere (for example a direct call to POST /api/badges, or an XP reset).
SELECT
  count(*) AS holders,
  count(*) FILTER (WHERE x.user_id IS NOT NULL) AS holders_with_capstone_xp,
  count(*) FILTER (WHERE x.user_id IS NULL) AS holders_without_capstone_xp
FROM public.user_badges ub
JOIN public.badges b ON b.id = ub.badge_id AND b.key = 'first_lesson'
LEFT JOIN (
  SELECT DISTINCT user_id FROM public.xp_events WHERE source_type = 'capstone'
) x ON x.user_id = ub.user_id;

-- Query 3. The backfill queued no badge email. Expected: 0 (a learner who submitted a capstone
-- or completed a first lesson in the same 15 minutes can add a genuine row).
SELECT count(*) AS badge_emails_queued_last_15_minutes
FROM public.email_queue
WHERE event_type = 'badge.earned'
  AND created_at > now() - interval '15 minutes';
