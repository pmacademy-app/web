-- Rollback for 20261227000001_clicks_and_tour.sql. Safe to re-run.
--
-- The app keeps working without these. Dropping them loses what they hold; export first:
--   SELECT * FROM public.click_counts ORDER BY click_date, path, target, kind;
--   SELECT id, tour_status, tour_step, tour_at FROM public.users WHERE tour_status IS NOT NULL;

SET search_path = public, pg_temp;

DROP FUNCTION IF EXISTS public.add_clicks(jsonb);
DROP TABLE IF EXISTS public.click_counts;
ALTER TABLE public.users
  DROP COLUMN IF EXISTS tour_status,
  DROP COLUMN IF EXISTS tour_step,
  DROP COLUMN IF EXISTS tour_at;

NOTIFY pgrst, 'reload schema';
