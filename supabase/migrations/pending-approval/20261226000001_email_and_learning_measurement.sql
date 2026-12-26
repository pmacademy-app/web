-- Email visits, email rotation, study time, public page views and weekly totals.
--
-- Additive only: six new tables and two functions. Nothing that exists is changed, and the app
-- works the same before this runs (every read and write of these tables tolerates their absence).
-- All six are service role only. Rows with a user_id go when the account is deleted.
-- page_views and weekly_totals hold counts only, never a name, address or user id.

SET search_path = public, pg_temp;

-- One row per email whose link was opened in a real browser. The id is the email_queue id. It is
-- not a foreign key: queue rows are deleted after 30 days and the visit is kept for 90.
CREATE TABLE IF NOT EXISTS public.email_visits (
  email_queue_id    uuid        PRIMARY KEY,
  user_id           uuid        REFERENCES public.users(id) ON DELETE CASCADE,
  template_key      text        NOT NULL,
  first_visit_at    timestamptz NOT NULL DEFAULT now(),
  signed_in_at      timestamptz,
  already_signed_in boolean     NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS email_visits_first_visit_at_idx ON public.email_visits (first_visit_at);
CREATE INDEX IF NOT EXISTS email_visits_user_id_idx ON public.email_visits (user_id, first_visit_at);

-- Which of the ten weekly emails a learner has had in the current round.
CREATE TABLE IF NOT EXISTS public.email_rotation (
  user_id       uuid        PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  had           text[]      NOT NULL DEFAULT '{}',
  round         integer     NOT NULL DEFAULT 0 CHECK (round >= 0),
  unanswered    integer     NOT NULL DEFAULT 0 CHECK (unanswered >= 0),
  pace          text        NOT NULL DEFAULT 'weekly' CHECK (pace IN ('weekly', 'fewer', 'stopped')),
  last_queue_id uuid,
  last_sent_at  timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Minutes studied and how far the learner got, per lesson per day in India time.
-- stage: 0 opened, 1 a quarter read, 2 half read, 3 three quarters read, 4 read to the end, 5 quiz opened.
CREATE TABLE IF NOT EXISTS public.lesson_study (
  user_id        uuid     NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  lesson_id      text     NOT NULL CHECK (char_length(lesson_id) <= 64),
  study_date     date     NOT NULL,
  active_seconds integer  NOT NULL DEFAULT 0 CHECK (active_seconds BETWEEN 0 AND 14400),
  stage          smallint NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 5),
  id             uuid     NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  PRIMARY KEY (user_id, lesson_id, study_date)
);
CREATE INDEX IF NOT EXISTS lesson_study_study_date_idx ON public.lesson_study (study_date);

-- One row per card review after the first, with the days since that card was last seen.
CREATE TABLE IF NOT EXISTS public.flashcard_reviews (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  flashcard_id text        NOT NULL CHECK (char_length(flashcard_id) <= 128),
  days_since   integer     NOT NULL CHECK (days_since >= 0),
  remembered   boolean     NOT NULL,
  reviewed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flashcard_reviews_reviewed_at_idx ON public.flashcard_reviews (reviewed_at);
CREATE INDEX IF NOT EXISTS flashcard_reviews_user_id_idx ON public.flashcard_reviews (user_id);

-- Counts per week (Monday, India time, as in the admin panel), kept for good. name is 'learning' or 'email:<template key>'.
CREATE TABLE IF NOT EXISTS public.weekly_totals (
  week_start date        NOT NULL,
  name       text        NOT NULL CHECK (char_length(name) <= 100),
  totals     jsonb       NOT NULL CHECK (jsonb_typeof(totals) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (week_start, name)
);

-- Views of each public page per day in India time and where they came from. Counts only: nothing about the
-- visitor is stored. landings are the views that started a visit (not from another Prodily page).
CREATE TABLE IF NOT EXISTS public.page_views (
  view_date date    NOT NULL,
  path      text    NOT NULL CHECK (path LIKE '/%' AND char_length(path) <= 200),
  source    text    NOT NULL CHECK (char_length(source) <= 40),
  views     integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  landings  integer NOT NULL DEFAULT 0 CHECK (landings >= 0),
  PRIMARY KEY (view_date, path, source)
);

ALTER TABLE public.page_views        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_visits      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_rotation    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_study      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_totals     ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_visits, public.email_rotation, public.lesson_study,
  public.flashcard_reviews, public.page_views, public.weekly_totals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_visits, public.email_rotation,
  public.lesson_study, public.flashcard_reviews, public.page_views, public.weekly_totals TO service_role;

-- Adds seconds and keeps the furthest stage in one statement, so two open tabs cannot lose time.
CREATE OR REPLACE FUNCTION public.add_lesson_study(p_user_id uuid, p_lesson_id text, p_seconds integer, p_stage smallint)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  INSERT INTO public.lesson_study AS ls (user_id, lesson_id, study_date, active_seconds, stage)
  VALUES (p_user_id, p_lesson_id, (now() AT TIME ZONE 'Asia/Kolkata')::date, LEAST(GREATEST(p_seconds, 0), 300), p_stage)
  ON CONFLICT (user_id, lesson_id, study_date) DO UPDATE
    SET active_seconds = LEAST(ls.active_seconds + EXCLUDED.active_seconds, 14400),
        stage = GREATEST(ls.stage, EXCLUDED.stage);
$$;
REVOKE ALL ON FUNCTION public.add_lesson_study(uuid, text, integer, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_lesson_study(uuid, text, integer, smallint) TO service_role;

CREATE OR REPLACE FUNCTION public.add_page_view(p_path text, p_source text, p_landing boolean)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  INSERT INTO public.page_views AS pv (view_date, path, source, views, landings)
  VALUES ((now() AT TIME ZONE 'Asia/Kolkata')::date, p_path, p_source, 1, p_landing::integer)
  ON CONFLICT (view_date, path, source) DO UPDATE
    SET views = pv.views + 1, landings = pv.landings + EXCLUDED.landings;
$$;
REVOKE ALL ON FUNCTION public.add_page_view(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_page_view(text, text, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';
