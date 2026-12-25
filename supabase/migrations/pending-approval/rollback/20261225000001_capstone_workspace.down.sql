-- Rollback for 20261225000001_capstone_workspace.sql. Safe to re-run.
--
-- Deploy code that does not use revision_content or brief_version BEFORE running this.
-- Dropping the columns loses unsubmitted revisions and the edition of each submission. Export first:
--   SELECT id, brief_version, revision_content FROM public.capstone_submissions
--   WHERE revision_content IS NOT NULL OR brief_version <> 1;
--
-- The reflections rule goes back as NOT VALID, so capstone reflections already saved are kept.

SET search_path = public, pg_temp;

ALTER TABLE public.capstone_submissions DROP CONSTRAINT IF EXISTS capstone_submissions_brief_version_check;
ALTER TABLE public.capstone_submissions
  DROP COLUMN IF EXISTS revision_content,
  DROP COLUMN IF EXISTS brief_version;

ALTER TABLE public.reflections DROP CONSTRAINT IF EXISTS reflections_lesson_id_check;
ALTER TABLE public.reflections
  ADD CONSTRAINT reflections_lesson_id_check CHECK (lesson_id LIKE 'les_%') NOT VALID;

NOTIFY pgrst, 'reload schema';
