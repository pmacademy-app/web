-- ISSUE-23: give the "First Step" badge to learners who already completed a lesson.
--
-- HELD IN pending-approval/. The Supabase CLI does not read this folder, so nothing
-- here runs on merge. The owner applies it by hand in the Supabase SQL editor.
-- Applied on production on 2026-12-23: 108 rows. Kept here, never moved.
--
-- Why: until the ISSUE-23 fix, only a capstone submission evaluated badges, so learners who
-- completed lessons without submitting a capstone never got a user_badges row for
-- 'first_lesson' (about 10 holders for about 118 learners with a completed lesson).
--
-- What it does: one INSERT into public.user_badges, one row per learner who has at least one
-- completed lesson and does not hold the badge yet. No other badge, table or column changes.
--
-- earned_at is the learner's real first completion time (the earliest completed_at), so the
-- badge shows the day it was earned. now() is used only if no completed row has a time.
--
-- Emails and notifications: NONE. Both are sent by application code (evaluateAndAwardBadges),
-- not by the database, and no trigger exists on user_badges. A learner who gets the row here
-- is also never emailed about it later, because the application skips badges already held.
--
-- Safe to re-run: ON CONFLICT DO NOTHING on the primary key (user_id, badge_id). Existing rows
-- keep their earned_at, and a second run inserts 0 rows.
--
-- Rollback: rollback/20261223000001_backfill_first_lesson_badge.down.sql
-- Validation: validation/20261223000001_backfill_first_lesson_badge_validation.sql

-- Stop, instead of reporting success with 0 rows, if the badge is missing from the catalog.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.badges WHERE key = 'first_lesson') THEN
    RAISE EXCEPTION 'badges has no first_lesson row: apply 20260805000005_seed_badges.sql first';
  END IF;
END;
$$;

INSERT INTO public.user_badges (user_id, badge_id, earned_at)
SELECT p.user_id, b.id, coalesce(min(p.completed_at), now())
FROM public.user_lesson_progress p
JOIN public.badges b ON b.key = 'first_lesson'
WHERE p.status = 'completed'
  AND p.user_id IS NOT NULL
GROUP BY p.user_id, b.id
ON CONFLICT (user_id, badge_id) DO NOTHING
-- Kept as the last statement so the SQL editor shows its rows.
-- Save this list (export as CSV): it is the exact record of who was given the badge here.
RETURNING user_id, earned_at;
