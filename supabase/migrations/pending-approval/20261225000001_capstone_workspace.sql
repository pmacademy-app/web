-- Capstone workspace: saved revisions, capstone reflections and brief versions.
--
-- HELD IN pending-approval/. The Supabase CLI does not read this folder, so nothing here runs on
-- merge. The owner applies it by hand in the Supabase SQL editor BEFORE the code is deployed.
--
-- Why:
-- 1. revision_content: a learner revising a reviewed capstone saw "Draft Saved" while nothing was
--    stored on the server. The revision now has its own column, so the reviewed version (which may
--    be public) stays as it is until the learner resubmits.
-- 2. reflections_lesson_id_check only accepted 'les_%', so every capstone reflection
--    ('capstone-<module>') was refused by the database and the learner was never told.
-- 3. brief_version: which edition of the brief a submission answers. Existing rows are edition 1,
--    so their rubric scores keep matching the criteria they were scored on.
--
-- Additive and safe to re-run. No existing row changes meaning, no data is deleted.
--
-- Privileges: unchanged. Writes stay service-role only; learners read their own rows through the
-- existing SELECT policy.
--
-- Precondition: 20261113000004_capstone_review_feedback.sql is applied.
-- Rollback: rollback/20261225000001_capstone_workspace.down.sql
-- Validation: validation/20261225000001_capstone_workspace_validation.sql

SET search_path = public, pg_temp;

ALTER TABLE public.capstone_submissions
  ADD COLUMN IF NOT EXISTS revision_content text,
  ADD COLUMN IF NOT EXISTS brief_version smallint NOT NULL DEFAULT 1;

COMMENT ON COLUMN public.capstone_submissions.revision_content IS
  'Unsubmitted revision of a reviewed capstone. NULL when there is none. Never shown publicly.';
COMMENT ON COLUMN public.capstone_submissions.brief_version IS
  'Edition of the capstone brief this submission answers. Rows from before editions are 1.';

ALTER TABLE public.capstone_submissions DROP CONSTRAINT IF EXISTS capstone_submissions_brief_version_check;
ALTER TABLE public.capstone_submissions
  ADD CONSTRAINT capstone_submissions_brief_version_check CHECK (brief_version >= 1);

ALTER TABLE public.reflections DROP CONSTRAINT IF EXISTS reflections_lesson_id_check;
ALTER TABLE public.reflections
  ADD CONSTRAINT reflections_lesson_id_check
  CHECK (lesson_id LIKE 'les\_%' OR lesson_id LIKE 'capstone-%');

-- PostgREST caches the schema; without this the new columns are unknown to the API until it reloads.
NOTIFY pgrst, 'reload schema';
