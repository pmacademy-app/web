-- Read-only checks for 20261227000002_click_rows_per_day.sql. Every row must show ok = true.

SELECT 'add_clicks_stops_at_2000' AS check_name,
       p.prosrc LIKE '%LIMIT 2000%' AND p.prosrc LIKE '%<= 2000%' AND p.prosrc NOT LIKE '%5000%' AS ok
FROM pg_proc p WHERE p.oid = 'public.add_clicks(jsonb)'::regprocedure
UNION ALL
SELECT 'add_clicks_locked_down',
       NOT has_function_privilege('anon', 'public.add_clicks(jsonb)', 'EXECUTE')
       AND NOT has_function_privilege('authenticated', 'public.add_clicks(jsonb)', 'EXECUTE')
       AND has_function_privilege('service_role', 'public.add_clicks(jsonb)', 'EXECUTE');
