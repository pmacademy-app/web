-- Rollback for 20261223000001: backfill of the "First Step" badge (ISSUE-23).
--
-- Not normally needed: every row the backfill inserts belongs to a learner who earned it.
--
-- Removes only rows whose earned_at is exactly the learner's first completion time, which is how
-- the backfill writes them. Rows awarded by the application are stamped a moment later (after the
-- response is sent), so they do not match and are kept. The exact list is the RETURNING output
-- saved when the backfill ran: prefer it if you have it, and use it for any row the backfill
-- stamped now() because the learner had no completed_at.
--
-- With the ISSUE-23 code deployed, a learner removed here earns the badge again, with an email,
-- on their next completed lesson.

DELETE FROM public.user_badges ub
USING public.badges b,
      (
        SELECT user_id, min(completed_at) AS first_completed_at
        FROM public.user_lesson_progress
        WHERE status = 'completed'
        GROUP BY user_id
      ) p
WHERE b.key = 'first_lesson'
  AND ub.badge_id = b.id
  AND ub.user_id = p.user_id
  AND ub.earned_at = p.first_completed_at
RETURNING ub.user_id, ub.earned_at;
