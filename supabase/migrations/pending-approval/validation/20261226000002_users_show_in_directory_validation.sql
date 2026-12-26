-- Validation for 20261226000002: every row returns ok = true right after it is applied.
-- Rows 3 and 4 may turn false later, when a learner changes their own settings.

SET search_path = public, pg_temp;

SELECT 'column_exists_default_off' AS check_name,
       EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'show_in_directory'
                  AND data_type = 'boolean' AND is_nullable = 'NO' AND column_default = 'false') AS ok
UNION ALL
SELECT 'learners_cannot_write',
       NOT has_column_privilege('authenticated', 'public.users', 'show_in_directory', 'UPDATE')
UNION ALL
SELECT 'no_private_or_unnamed_learner_listed',
       NOT EXISTS (SELECT 1 FROM public.users
                    WHERE show_in_directory AND (NOT is_portfolio_public OR username IS NULL))
UNION ALL
SELECT 'no_leaderboard_opt_out_listed',
       NOT EXISTS (SELECT 1 FROM public.users u
                     JOIN public.user_leaderboard_settings s ON s.user_id = u.id
                    WHERE u.show_in_directory AND s.is_opted_in = false);

-- How many learners the page will list (public, switched on, at least one finished lesson).
SELECT count(*) AS learners_listed
  FROM public.users u
 WHERE u.show_in_directory AND u.is_portfolio_public AND u.username IS NOT NULL
   AND EXISTS (SELECT 1 FROM public.user_lesson_progress p
                WHERE p.user_id = u.id AND p.status = 'completed');
