-- Rollback for 20261223000002: backfill of the other badges (ISSUE-23).
--
-- Not normally needed: every row the backfill inserts belongs to a learner who earned it.
--
-- Removes only the rows the backfill wrote. It stamped earned_at one microsecond past a whole
-- millisecond, and the application always writes whole milliseconds.
--
-- With the ISSUE-23 code deployed, a learner removed here earns the badge again, with an email,
-- on their next completed lesson.

DELETE FROM public.user_badges ub
USING public.badges b
WHERE b.id = ub.badge_id
  AND b.key IN (
    'module_complete', 'curriculum_explorer', 'pm_academy_graduate', 'first_perfect_quiz',
    'quiz_master', 'first_level_up', 'xp_1000', 'xp_5000',
    'streak_7', 'streak_30', 'first_capstone', 'capstones_all'
  )
  AND ub.earned_at = date_trunc('milliseconds', ub.earned_at) + interval '1 microsecond'
RETURNING ub.user_id, b.key, ub.earned_at;
