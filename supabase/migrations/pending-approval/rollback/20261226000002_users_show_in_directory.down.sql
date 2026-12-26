-- Rollback for 20261226000002: remove the directory switch. The learner list becomes empty and
-- the switch disappears from Settings. Every learner's choice is lost: applying the migration
-- again lists everyone with a public portfolio again, so export the column first:
--   SELECT id, show_in_directory FROM public.users;

SET search_path = public, pg_temp;

ALTER TABLE public.users DROP COLUMN IF EXISTS show_in_directory;
