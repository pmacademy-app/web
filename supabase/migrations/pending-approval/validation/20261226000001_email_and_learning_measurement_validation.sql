-- Read-only checks for 20261226000001_email_and_learning_measurement.sql. Every row must show ok = true.

WITH t(name) AS (
  VALUES ('email_visits'), ('email_rotation'), ('lesson_study'), ('flashcard_reviews'), ('weekly_totals'), ('page_views')
)
SELECT name || '_locked_down' AS check_name,
       COALESCE(c.relrowsecurity, false)
       AND NOT has_table_privilege('anon', 'public.' || name, 'SELECT, INSERT, UPDATE, DELETE')
       AND NOT has_table_privilege('authenticated', 'public.' || name, 'SELECT, INSERT, UPDATE, DELETE')
       AND has_table_privilege('service_role', 'public.' || name, 'INSERT') AS ok
FROM t JOIN pg_class c ON c.oid = ('public.' || name)::regclass
UNION ALL
SELECT 'add_lesson_study_locked_down',
       NOT has_function_privilege('anon', 'public.add_lesson_study(uuid, text, integer, smallint)', 'EXECUTE')
       AND NOT has_function_privilege('authenticated', 'public.add_lesson_study(uuid, text, integer, smallint)', 'EXECUTE')
       AND has_function_privilege('service_role', 'public.add_lesson_study(uuid, text, integer, smallint)', 'EXECUTE')
UNION ALL
SELECT 'add_page_view_locked_down',
       NOT has_function_privilege('anon', 'public.add_page_view(text, text, boolean)', 'EXECUTE')
       AND NOT has_function_privilege('authenticated', 'public.add_page_view(text, text, boolean)', 'EXECUTE')
       AND has_function_privilege('service_role', 'public.add_page_view(text, text, boolean)', 'EXECUTE');
