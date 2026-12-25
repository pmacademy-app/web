# Database (Prodily)

**Database:** PostgreSQL (Supabase)
**Schema reference:** `apps/web/types/database.ts`, re-exported by `apps/web/lib/supabase.ts`

---

## 1. Migrations

- Schema changes are SQL files in `supabase/migrations/`. Top-level files are applied to production automatically on merge to `main`.
- `rollback/`, `validation/` and `pending-approval/` are never read by the Supabase CLI.
- Files in `pending-approval/` are applied by hand in the SQL editor and usually stay in that folder. So a file there may or may not be applied: see [`pending-approval/README.md`](../supabase/migrations/pending-approval/README.md), and check the database itself.
- CI replays all top-level migrations, plus the held files listed in `supabase/tests/held-migrations.txt`, when a change touches the database.

---

## 2. Access Rules

- **Row Level Security** protects user-owned tables. pgTAP tests in `supabase/tests/` check the main policies.
- **Service role:** server routes use `createServiceRoleClient()` for system tables. Learners cannot write their own `public.users` row directly.
- The admin console (separate repository) shares this database.

---

## 3. Tables

### Users and Learning
- `users`: profile, `total_xp`, `level`, `is_admin`, `is_fellow`, streak columns, portfolio settings (`is_portfolio_public`, `portfolio_layout`, `featured_capstone_id`, `portfolio_view_count`, `portfolio_verification_override`), `avatar_frame`, `curriculum_access_override`, `weekly_goal_lessons`, onboarding and signup source columns, and consent columns (`terms_accepted_at`, `terms_version`, `privacy_version`, `age_confirmed_at`, `age_confirmed_minimum`). A NULL consent value means the account is older than consent capture.
- `xp_events`: append-only XP ledger.
- `user_lesson_progress`: lesson status, `quiz_score`, `best_score`, `completed_at`. A lesson quiz passes at 70 percent.
- `quiz_attempts`, `reflections`, `user_flashcard_srs` (SM-2 state).
- `badges`, `user_badges`.
- `capstone_submissions`: deliverables, review status, `is_public`, `brief_version` (brief edition) and `revision_content` (unsubmitted revision of a reviewed capstone, never public).
- `certificates`: issued certificates. Every certificate uses one layout, see [`PORTFOLIO.md`](PORTFOLIO.md).

### Leaderboard and Social
- `cohorts`, `cohort_members`: opt-in interest groups.
- `user_friends`: one-way add for accountability, no accept step. See [`LEADERBOARD.md`](LEADERBOARD.md).
- `user_leaderboard_settings`: visibility opt-in and opt-out.

### Fellows and Referrals
- `fellow_requests`: `pending`, `approved` or `rejected`, reviewed in the admin console.
- `referrals`: referral attribution. See [`USER_SYSTEM.md`](USER_SYSTEM.md).

### Email and Notifications
- `email_queue`: queued email, with `provider` and `provider_attempts`. A permanently failed email stays here with `status = 'dead_letter'`.
- `email_broadcasts`, `in_app_broadcasts`: campaigns.
- `email_suppressions`: addresses that bounced or complained.
- `email_delivery_events`, `notification_events`: delivery logs.
- `in_app_notifications`, `user_notification_preferences`.
- `notification_templates`, `notification_template_versions`: versioned templates.
- `notification_feature_flags`: not read by the app. Live flags are in `system_settings` (`key = 'feature_flags'`).
- `system_announcements`, `user_announcement_dismissals`.

### Feedback
- `testimonials`, `contact_messages`.
- `user_feedback` (also holds lesson ratings, through `lesson_id`, `type`, `tags`), `user_feedback_prompts`.

### Platform
- `system_settings`: JSON configuration.
- `system_errors`: failure log. `severity` is derived from `kind` (`critical`, `error`, `warning`). Repeats within 15 minutes raise `occurrence_count`. See [`ERROR_MONITORING.md`](ERROR_MONITORING.md).
- `admin_audit_logs`, `rate_limits`.
- `product_events`: server-side product events.
- `security_event_counts`, `security_digests`: daily security counts and summary. Created by `20261119000007_security_events.sql` (applied by hand 2026-11-21) and not in `types/database.ts`.
- `waitlist`: old pre-launch sign-ups. Nothing writes to it. Its drop is held in `pending-approval/`; export the rows first, they are personal data.
