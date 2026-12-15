-- Signup source: where each learner came from.
--
-- public.users has no attribution column today (564 learners, source unknown). The signup
-- page reads utm_source, utm_medium, utm_campaign and utm_content from its own URL (no
-- cookie involved) and posts them with an optional "How did you hear about Prodily?" answer.
-- The signup route writes them with the service role, in a best-effort update after the row
-- exists, and also puts them on the 'signup' product event, so the app works with or
-- without this migration.
--
-- Values are lowercased, [a-z0-9_.-] only, at most 64 characters (charset enforced in the app,
-- length enforced here by CHECK). signup_heard_from is one of a fixed list. Existing rows stay NULL: their
-- source is genuinely unknown.
--
-- Written only by the server (learner writes to public.users are revoked by
-- 20261027000002). No new grants. Additive, nullable, re-runnable, validates itself.

SET search_path = public, pg_temp;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS signup_source text,
  ADD COLUMN IF NOT EXISTS signup_medium text,
  ADD COLUMN IF NOT EXISTS signup_campaign text,
  ADD COLUMN IF NOT EXISTS signup_content text,
  ADD COLUMN IF NOT EXISTS signup_heard_from text;

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_source_check;
ALTER TABLE public.users ADD CONSTRAINT users_signup_source_check
  CHECK (signup_source IS NULL OR char_length(signup_source) BETWEEN 1 AND 64);

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_medium_check;
ALTER TABLE public.users ADD CONSTRAINT users_signup_medium_check
  CHECK (signup_medium IS NULL OR char_length(signup_medium) BETWEEN 1 AND 64);

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_campaign_check;
ALTER TABLE public.users ADD CONSTRAINT users_signup_campaign_check
  CHECK (signup_campaign IS NULL OR char_length(signup_campaign) BETWEEN 1 AND 64);

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_content_check;
ALTER TABLE public.users ADD CONSTRAINT users_signup_content_check
  CHECK (signup_content IS NULL OR char_length(signup_content) BETWEEN 1 AND 64);

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_heard_from_check;
ALTER TABLE public.users ADD CONSTRAINT users_signup_heard_from_check
  CHECK (signup_heard_from IS NULL OR signup_heard_from IN (
    'linkedin', 'instagram', 'youtube', 'google_search',
    'friend_or_classmate', 'reddit_or_community', 'other'
  ));

COMMENT ON COLUMN public.users.signup_source IS
  'utm_source from the signup URL, lowercased, max 64. NULL = unknown (all learners before this column).';
COMMENT ON COLUMN public.users.signup_medium IS 'utm_medium from the signup URL, lowercased, max 64.';
COMMENT ON COLUMN public.users.signup_campaign IS 'utm_campaign from the signup URL, lowercased, max 64.';
COMMENT ON COLUMN public.users.signup_content IS 'utm_content from the signup URL, lowercased, max 64.';
COMMENT ON COLUMN public.users.signup_heard_from IS
  'Optional self-reported answer to "How did you hear about Prodily?": one of a fixed list.';

-- Note: write access to these columns follows the table-level grants on public.users. Until
-- 20261027000002_lock_public_users.sql is applied, an authenticated learner can update their own
-- row (RLS) and so could change their own signup_* values, which are length and list checked
-- and only used for channel analytics. The app writes them with the service role. This file
-- deliberately does not assert the lock, because it must replay before that held migration.
DO $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY ARRAY['signup_source', 'signup_medium', 'signup_campaign', 'signup_content', 'signup_heard_from']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'users' AND column_name = col
    ) THEN
      RAISE EXCEPTION 'users.% was not created.', col;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_constraint
       WHERE conrelid = 'public.users'::regclass
         AND conname IN ('users_signup_source_check', 'users_signup_medium_check', 'users_signup_campaign_check',
                         'users_signup_content_check', 'users_signup_heard_from_check')) <> 5 THEN
    RAISE EXCEPTION 'A users_signup_* check constraint is missing.';
  END IF;
END $$;
