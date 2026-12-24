-- Read-only checks for 20261225000001_capstone_workspace.sql. Every row must show ok = true.

SELECT 'revision_content_exists' AS check_name,
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'capstone_submissions'
                 AND column_name = 'revision_content') AS ok
UNION ALL
SELECT 'brief_version_not_null',
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'capstone_submissions'
                 AND column_name = 'brief_version' AND is_nullable = 'NO')
UNION ALL
SELECT 'reflections_accept_capstones',
       EXISTS (SELECT 1 FROM pg_constraint
               WHERE conname = 'reflections_lesson_id_check'
                 AND conrelid = 'public.reflections'::regclass
                 AND pg_get_constraintdef(oid) LIKE '%capstone-%')
UNION ALL
SELECT 'learners_cannot_write_capstones',
       NOT has_table_privilege('anon', 'public.capstone_submissions', 'INSERT, UPDATE, DELETE')
       AND NOT has_table_privilege('authenticated', 'public.capstone_submissions', 'INSERT, UPDATE, DELETE');
