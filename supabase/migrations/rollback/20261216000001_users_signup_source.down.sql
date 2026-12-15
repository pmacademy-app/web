-- Rollback for 20261216000001: drop the signup source columns. The signup route treats a
-- missing column as "not recorded" and still creates the account; the 'signup' product
-- events keep their copy of the values. Data in these columns is lost. Re-runnable.

SET search_path = public, pg_temp;

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_source_check;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_medium_check;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_campaign_check;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_content_check;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_signup_heard_from_check;

ALTER TABLE public.users
  DROP COLUMN IF EXISTS signup_source,
  DROP COLUMN IF EXISTS signup_medium,
  DROP COLUMN IF EXISTS signup_campaign,
  DROP COLUMN IF EXISTS signup_content,
  DROP COLUMN IF EXISTS signup_heard_from;
