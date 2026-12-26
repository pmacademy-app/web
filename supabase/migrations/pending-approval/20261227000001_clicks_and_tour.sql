-- Click counts and the quick tour record.
--
-- HELD IN pending-approval/. Additive only: one new table, one function and three nullable columns
-- on users. The app works the same before this runs (every read and write of them tolerates their
-- absence). click_counts is service role only and holds counts only, never a user id.

SET search_path = public, pg_temp;

-- Clicks per day in India time, page and button or link.
CREATE TABLE IF NOT EXISTS public.click_counts (
  click_date date    NOT NULL,
  path       text    NOT NULL CHECK (path LIKE '/%' AND char_length(path) <= 200),
  target     text    NOT NULL CHECK (char_length(target) <= 80),
  kind       text    NOT NULL CHECK (kind IN ('link', 'button')),
  clicks     integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  PRIMARY KEY (click_date, path, target, kind)
);

ALTER TABLE public.click_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.click_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.click_counts TO service_role;

-- Adds the first 25 clicks of a batch. Once a day holds 5,000 rows no new row is started
-- (two calls at once may pass it by a few rows); rows already there keep counting.
CREATE OR REPLACE FUNCTION public.add_clicks(p_clicks jsonb)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH today AS (
    SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS d
  ), batch AS (
    SELECT e->>'path' AS path, e->>'target' AS target, e->>'kind' AS kind, count(*)::integer AS n
    FROM jsonb_array_elements(p_clicks) WITH ORDINALITY AS a(e, i)
    WHERE i <= 25
    GROUP BY 1, 2, 3
  ), marked AS (
    SELECT b.*, c.path IS NOT NULL AS seen
    FROM batch b
    LEFT JOIN public.click_counts c
      ON c.click_date = (SELECT d FROM today) AND c.path = b.path AND c.target = b.target AND c.kind = b.kind
  ), ranked AS (
    SELECT m.*, row_number() OVER (PARTITION BY seen ORDER BY path, target, kind) AS place
    FROM marked m
  )
  INSERT INTO public.click_counts AS cc (click_date, path, target, kind, clicks)
  SELECT (SELECT d FROM today), path, target, kind, n
  FROM ranked
  WHERE seen OR place + (
    SELECT count(*) FROM (
      SELECT 1 FROM public.click_counts WHERE click_date = (SELECT d FROM today) LIMIT 5000
    ) x
  ) <= 5000
  ORDER BY path, target, kind
  ON CONFLICT (click_date, path, target, kind) DO UPDATE SET clicks = cc.clicks + EXCLUDED.clicks;
$$;
REVOKE ALL ON FUNCTION public.add_clicks(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_clicks(jsonb) TO service_role;

-- Null: never opened, or opened before this was recorded.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS tour_status text CHECK (tour_status IN ('opened', 'skipped', 'finished')),
  ADD COLUMN IF NOT EXISTS tour_step smallint CHECK (tour_step BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS tour_at timestamptz;

NOTIFY pgrst, 'reload schema';
