-- Rollback for 20261227000002_click_rows_per_day.sql: back to 5,000 rows a day. Safe to re-run.

SET search_path = public, pg_temp;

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

NOTIFY pgrst, 'reload schema';
