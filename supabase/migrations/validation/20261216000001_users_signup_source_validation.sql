-- Validation for 20261216000001: every row returns ok = true.

SET search_path = public, pg_temp;

SELECT 'columns_exist_nullable_text' AS check_name,
       (SELECT count(*) FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'users' AND is_nullable = 'YES' AND data_type = 'text'
           AND column_name IN ('signup_source', 'signup_medium', 'signup_campaign', 'signup_content', 'signup_heard_from')) = 5 AS ok
UNION ALL
SELECT 'check_constraints',
       (SELECT count(*) FROM pg_constraint
         WHERE conrelid = 'public.users'::regclass
           AND conname IN ('users_signup_source_check', 'users_signup_medium_check', 'users_signup_campaign_check',
                           'users_signup_content_check', 'users_signup_heard_from_check')) = 5
UNION ALL
SELECT 'learners_cannot_write',
       NOT (has_column_privilege('authenticated', 'public.users', 'signup_source', 'UPDATE')
         OR has_column_privilege('authenticated', 'public.users', 'signup_medium', 'UPDATE')
         OR has_column_privilege('authenticated', 'public.users', 'signup_campaign', 'UPDATE')
         OR has_column_privilege('authenticated', 'public.users', 'signup_content', 'UPDATE')
         OR has_column_privilege('authenticated', 'public.users', 'signup_heard_from', 'UPDATE'))
UNION ALL
SELECT 'anon_cannot_write',
       NOT (has_column_privilege('anon', 'public.users', 'signup_source', 'UPDATE')
         OR has_column_privilege('anon', 'public.users', 'signup_heard_from', 'UPDATE'));
