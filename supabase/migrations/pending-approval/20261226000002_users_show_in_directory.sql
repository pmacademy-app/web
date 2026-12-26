-- Learner directory: may this learner be listed on /learners and the homepage?
--
-- Separate from is_portfolio_public, which only decides whether /p/<username> opens. New
-- accounts start with the listing OFF. Learners who have a public portfolio with an address
-- when this runs start with it ON (owner decision, 2026-12-26), except those who opted out
-- of the leaderboard: they already asked not to be ranked in front of others.
--
-- The switch is set once, when the column is created. Running this file again never turns a
-- learner's listing back on. Written only by the server. Additive, validates itself.

SET search_path = public, pg_temp;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'show_in_directory'
  ) THEN
    ALTER TABLE public.users ADD COLUMN show_in_directory boolean NOT NULL DEFAULT false;

    UPDATE public.users u
       SET show_in_directory = true
     WHERE u.is_portfolio_public
       AND u.username IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.user_leaderboard_settings s
          WHERE s.user_id = u.id AND s.is_opted_in = false
       );
  END IF;
END $$;

COMMENT ON COLUMN public.users.show_in_directory IS
  'Learner allows being listed on /learners and the homepage. Off for new accounts. Only used while the portfolio is public.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'show_in_directory'
       AND data_type = 'boolean' AND is_nullable = 'NO' AND column_default = 'false'
  ) THEN
    RAISE EXCEPTION 'users.show_in_directory is missing or has the wrong type or default.';
  END IF;
  IF has_column_privilege('authenticated', 'public.users', 'show_in_directory', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated can write public.users. Apply 20261027000002_lock_public_users.sql first.';
  END IF;
END $$;
