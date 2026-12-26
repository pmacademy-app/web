-- Read-only checks for 20261227000003_quiz_submit_lock.sql. Every row must show ok = true.
SELECT 'one submit at a time' AS check,
  pg_get_functiondef('public.record_lesson_quiz_completion(uuid, text, integer, integer, integer, jsonb, integer, integer)'::regprocedure) LIKE '%pg_advisory_xact_lock%' AS ok
UNION ALL
SELECT 'lesson still needs 70 percent',
  pg_get_functiondef('public.record_lesson_quiz_completion(uuid, text, integer, integer, integer, jsonb, integer, integer)'::regprocedure) LIKE '%v_new_best >= 70%'
UNION ALL
SELECT 'server only',
  has_function_privilege('service_role', 'public.record_lesson_quiz_completion(uuid, text, integer, integer, integer, jsonb, integer, integer)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.record_lesson_quiz_completion(uuid, text, integer, integer, integer, jsonb, integer, integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.record_lesson_quiz_completion(uuid, text, integer, integer, integer, jsonb, integer, integer)', 'EXECUTE');
