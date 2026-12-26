-- Read-only checks for 20261227000001_clicks_and_tour.sql. Every row must show ok = true.

SELECT 'click_counts_locked_down' AS check_name,
       c.relrowsecurity
       AND NOT has_table_privilege('anon', 'public.click_counts', 'SELECT, INSERT, UPDATE, DELETE')
       AND NOT has_table_privilege('authenticated', 'public.click_counts', 'SELECT, INSERT, UPDATE, DELETE')
       AND has_table_privilege('service_role', 'public.click_counts', 'INSERT') AS ok
FROM pg_class c WHERE c.oid = 'public.click_counts'::regclass
UNION ALL
SELECT 'add_clicks_locked_down',
       NOT has_function_privilege('anon', 'public.add_clicks(jsonb)', 'EXECUTE')
       AND NOT has_function_privilege('authenticated', 'public.add_clicks(jsonb)', 'EXECUTE')
       AND has_function_privilege('service_role', 'public.add_clicks(jsonb)', 'EXECUTE')
UNION ALL
SELECT 'users_tour_columns', count(*) = 3
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'users' AND column_name IN ('tour_status', 'tour_step', 'tour_at');
