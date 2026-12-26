-- Rollback for 20261226000001_email_and_learning_measurement.sql. Safe to re-run.
--
-- The app keeps working without these tables. Dropping them loses what they hold; export
-- weekly_totals first, because it cannot be rebuilt once the older rows are swept:
--   SELECT * FROM public.weekly_totals ORDER BY week_start, name;
--   SELECT * FROM public.page_views ORDER BY view_date, path, source;
-- Dropping email_rotation also forgets who asked for fewer or no weekly emails:
--   SELECT user_id, pace FROM public.email_rotation WHERE pace <> 'weekly';

SET search_path = public, pg_temp;

DROP FUNCTION IF EXISTS public.add_lesson_study(uuid, text, integer, smallint);
DROP FUNCTION IF EXISTS public.add_page_view(text, text, boolean);
DROP TABLE IF EXISTS public.page_views;
DROP TABLE IF EXISTS public.email_visits;
DROP TABLE IF EXISTS public.email_rotation;
DROP TABLE IF EXISTS public.lesson_study;
DROP TABLE IF EXISTS public.flashcard_reviews;
DROP TABLE IF EXISTS public.weekly_totals;

NOTIFY pgrst, 'reload schema';
