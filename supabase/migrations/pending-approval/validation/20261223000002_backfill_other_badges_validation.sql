-- Validation for 20261223000002: backfill of the other badges (ISSUE-23).
--
-- Read-only. Run query 1 before and after the backfill, and query 2 after it.
-- Run in the Supabase SQL editor as postgres.

-- Query 1. For each badge: who qualifies, who holds it, who is missing it.
-- Before: missing is the number of rows the backfill will insert. After: missing is 0.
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
)
SELECT
  b.key,
  count(e.user_id) AS eligible,
  (SELECT count(*) FROM public.user_badges h WHERE h.badge_id = b.id) AS holders,
  count(e.user_id) FILTER (WHERE ub.user_id IS NULL) AS missing,
  count(e.user_id) FILTER (WHERE e.reached_at IS NULL) AS without_a_date
FROM public.badges b
JOIN eligible e ON e.badge_key = b.key
LEFT JOIN public.user_badges ub ON ub.badge_id = b.id AND ub.user_id = e.user_id
GROUP BY b.id, b.key
ORDER BY b.key;

-- Query 2. The backfill queued no badge email. Expected: 0 (a learner who earned a badge in the
-- same 15 minutes can add a genuine row).
SELECT count(*) AS badge_emails_queued_last_15_minutes
FROM public.email_queue
WHERE event_type = 'badge.earned'
  AND created_at > now() - interval '15 minutes';
