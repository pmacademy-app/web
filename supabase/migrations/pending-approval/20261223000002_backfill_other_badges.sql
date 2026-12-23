-- ISSUE-23: give learners the other badges they had already earned by studying.
--
-- HELD IN pending-approval/. The Supabase CLI does not read this folder, so nothing
-- here runs on merge. It is applied by hand in the Supabase SQL editor.
--
-- Why: until the ISSUE-23 fix, only a capstone submission evaluated badges, so learners who
-- never submitted one have no user_badges row for badges they earned (for example 52 of the 62
-- learners at level 2 or higher). 20261223000001 repaired "First Step"; this repairs the rest.
--
-- What it does: one INSERT into public.user_badges, one row per learner and badge that meets the
-- rule in apps/web/lib/badges/badges.ts and is not held yet. No other table or column changes.
--
-- Left out on purpose, as in apps/web/lib/badges/evaluate-after-xp.ts:
--   portfolio_published: portfolios are public by default, so almost everyone would "earn" it.
--   streak_comeback: its rule looks at freezes a learner still has, not at one they used.
--
-- earned_at is the real moment where the data has one (the lesson, quiz, XP or capstone that
-- reached the goal), otherwise now(). Quiz badges use the day the lesson was completed, because
-- the day of a later perfect retake is not stored. It is cut to the millisecond plus ONE MICROSECOND. The
-- application writes whole milliseconds, so the rollback can tell these rows apart exactly.
--
-- Emails and notifications: NONE. Both are sent by application code (evaluateAndAwardBadges),
-- not by the database, and no trigger exists on user_badges. A learner who gets a row here is
-- also never emailed about it later, because the application skips badges already held.
--
-- Safe to re-run: ON CONFLICT DO NOTHING on the primary key (user_id, badge_id).
--
-- Rollback: rollback/20261223000002_backfill_other_badges.down.sql
-- Validation: validation/20261223000002_backfill_other_badges_validation.sql

-- Stop, instead of skipping a badge in silence, if one is missing from the catalog.
DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(k, ', ') INTO missing
  FROM unnest(ARRAY[
    'module_complete', 'curriculum_explorer', 'pm_academy_graduate', 'first_perfect_quiz',
    'quiz_master', 'first_level_up', 'xp_1000', 'xp_5000',
    'streak_7', 'streak_30', 'first_capstone', 'capstones_all'
  ]) AS k
  WHERE NOT EXISTS (SELECT 1 FROM public.badges b WHERE b.key = k);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'badges has no row for: %', missing;
  END IF;
END;
$$;

WITH module_lessons (module, lesson_ids) AS (
  -- The nine modules of MODULE_LESSON_MAP in apps/web/lib/curriculum-registry.ts.
  VALUES
    ('foundations', ARRAY['les_zoyq8a', 'les_prrl23', 'les_0q4aih', 'les_04ix6b', 'les_aovj2y', 'les_8trb62', 'les_5rbthl', 'les_8psivf', 'les_ji9a3x', 'les_qvbz2l']),
    ('discovery', ARRAY['les_4kpbq6', 'les_3dziur', 'les_q9i0or', 'les_89s8go', 'les_ftgikz', 'les_ta3qpf', 'les_4s6aif', 'les_9gu1rs', 'les_sgqm62', 'les_abduwx']),
    ('design', ARRAY['les_bhb1lc', 'les_apad14', 'les_anj59m', 'les_6qg1gx', 'les_ejgikb', 'les_emiqho', 'les_go5z1d', 'les_7r8npj', 'les_8prxyi', 'les_o9xo51']),
    ('execution', ARRAY['les_091713', 'les_xtr1yz', 'les_kqyucz', 'les_vlut0b', 'les_85m4a2', 'les_9kvh15', 'les_ryzl1c', 'les_9ep1op', 'les_soowpy', 'les_bzugx4']),
    ('growth', ARRAY['les_0iss34', 'les_2s2fxc', 'les_qh7yql', 'les_nbz9ul', 'les_o7sbis', 'les_nga5oo', 'les_55ex5m', 'les_4yd2s2', 'les_jpjusz', 'les_r918sq']),
    ('leadership', ARRAY['les_vs8e8k', 'les_e61wb6', 'les_bxs9uj', 'les_4uxpqc', 'les_f7hmc8', 'les_rto8ua', 'les_92tjmj', 'les_0dl7q7', 'les_bynvto', 'les_viunwn']),
    ('technical', ARRAY['les_nyhd19', 'les_2h4woh', 'les_yhcrnj', 'les_43g66w', 'les_t2ezpj', 'les_m2bfi1', 'les_md1mad', 'les_3zk3iz', 'les_ymfbn4', 'les_ilrn3g']),
    ('strategy', ARRAY['les_e18dsm', 'les_ju047h', 'les_7e3jva', 'les_la2hwd', 'les_0tbo74', 'les_x2upyf', 'les_eyguum', 'les_7ndnsg', 'les_585ko0', 'les_td6v2u']),
    ('capstone', ARRAY['les_cc0i59', 'les_iha8tr', 'les_dbv3t4', 'les_l483t4', 'les_iofm90', 'les_zxebwb', 'les_801f2o', 'les_30s3xp', 'les_0j03yx', 'les_efapbf'])
),
done AS (
  SELECT user_id, lesson_id, completed_at,
         coalesce(quiz_score, 0) = 100 AS perfect,
         coalesce(quiz_score, 0) = 100 AND quiz_attempts = 1 AS perfect_first_try
  FROM public.user_lesson_progress
  WHERE status = 'completed' AND user_id IS NOT NULL
),
nth_lesson AS (
  SELECT user_id, completed_at, row_number() OVER (PARTITION BY user_id ORDER BY completed_at) AS n
  FROM done
),
nth_perfect AS (
  SELECT user_id, completed_at, row_number() OVER (PARTITION BY user_id ORDER BY completed_at) AS n
  FROM done
  WHERE perfect
),
finished_modules AS (
  SELECT d.user_id, m.module, max(d.completed_at) AS finished_at
  FROM done d
  JOIN module_lessons m ON d.lesson_id = ANY (m.lesson_ids)
  GROUP BY d.user_id, m.module, m.lesson_ids
  HAVING count(DISTINCT d.lesson_id) = cardinality(m.lesson_ids)
),
running_xp AS (
  SELECT user_id, created_at, sum(xp_amount) OVER (PARTITION BY user_id ORDER BY created_at, id) AS total
  FROM public.xp_events
),
nth_capstone AS (
  SELECT user_id, submitted_at, row_number() OVER (PARTITION BY user_id ORDER BY submitted_at) AS n
  FROM public.capstone_submissions
  WHERE status IN ('submitted', 'reviewed') AND user_id IS NOT NULL
),
eligible (user_id, badge_key, reached_at) AS (
  SELECT user_id, 'module_complete', min(finished_at) FROM finished_modules GROUP BY user_id
  UNION ALL
  SELECT user_id, 'curriculum_explorer', completed_at FROM nth_lesson WHERE n = 30
  UNION ALL
  SELECT user_id, 'pm_academy_graduate', completed_at FROM nth_lesson WHERE n = 90
  UNION ALL
  SELECT user_id, 'first_perfect_quiz', min(completed_at) FROM done WHERE perfect_first_try GROUP BY user_id
  UNION ALL
  SELECT user_id, 'quiz_master', completed_at FROM nth_perfect WHERE n = 10
  UNION ALL
  SELECT id, 'first_level_up', (SELECT min(x.created_at) FROM running_xp x WHERE x.user_id = u.id AND x.total >= 250)
  FROM public.users u WHERE level >= 2
  UNION ALL
  SELECT id, 'xp_1000', (SELECT min(x.created_at) FROM running_xp x WHERE x.user_id = u.id AND x.total >= 1000)
  FROM public.users u WHERE total_xp >= 1000
  UNION ALL
  SELECT id, 'xp_5000', (SELECT min(x.created_at) FROM running_xp x WHERE x.user_id = u.id AND x.total >= 5000)
  FROM public.users u WHERE total_xp >= 5000
  UNION ALL
  -- The day a streak reached its goal is not stored.
  SELECT id, 'streak_7', NULL::timestamptz FROM public.users WHERE greatest(current_streak, longest_streak) >= 7
  UNION ALL
  SELECT id, 'streak_30', NULL::timestamptz FROM public.users WHERE greatest(current_streak, longest_streak) >= 30
  UNION ALL
  SELECT user_id, 'first_capstone', submitted_at FROM nth_capstone WHERE n = 1
  UNION ALL
  SELECT user_id, 'capstones_all', submitted_at FROM nth_capstone WHERE n = 9
),
inserted AS (
  INSERT INTO public.user_badges (user_id, badge_id, earned_at)
  SELECT e.user_id, b.id,
         date_trunc('milliseconds', least(coalesce(e.reached_at, now()), now())) + interval '1 microsecond'
  FROM eligible e
  JOIN public.badges b ON b.key = e.badge_key
  ON CONFLICT (user_id, badge_id) DO NOTHING
  RETURNING badge_id, earned_at
)
-- How many learners were given each badge. The rows themselves keep the microsecond mark.
SELECT b.key, count(*) AS given, min(i.earned_at) AS first_earned, max(i.earned_at) AS last_earned
FROM inserted i
JOIN public.badges b ON b.id = i.badge_id
GROUP BY b.key
ORDER BY b.key;
