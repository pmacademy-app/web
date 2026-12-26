# Roadmap: what is left

**Updated:** 2026-12-25

The October 2026 plan (AG-01 to AG-34) and the December app audit are built and on `main`. This file lists only what is still open. What shipped is in [`CHANGELOG.md`](CHANGELOG.md); known bugs are in [`ISSUES_KNOWN.md`](ISSUES_KNOWN.md).

The old plan, audit reports and task briefs were removed in the December cleanup. Read them with `git show 65860a1a:<path>`, for example `git show 65860a1a:08-IMPLEMENTATION-PLAN.md`.

## Owner decisions that bind all work

- Email verification stays OFF.
- Shipped features have their flags ON by default.
- Zero budget: free tiers only. The one exception is the daily blog job, which may use up to 3 dollars of API credit a post.
- No AI grader. No dark mode. No em-dashes in copy or docs.
- The capstone threshold experiment stays off until product signs off.

## 1. Held migrations not recorded as applied

They live in `supabase/migrations/pending-approval/`. Steps and undo for each are in its [README](../supabase/migrations/pending-approval/README.md). Before running one, check whether production already has it: some were applied by hand and noted late.

| File | What is missing until it runs |
|---|---|
| `20261226000002_users_show_in_directory.sql` | The learners page stays empty, its homepage section and Settings switch stay hidden |
| `20261113000006_weekly_goal.sql` | The weekly goal, in Settings, on the dashboard and in the recap. **Needs the owner's yes on the reminder email first** |
| `20261113000001_scrub_dead_letter_auth_links.sql` | Old expired sign-in links stay in failed email rows |
| `20261113000002_before_user_created_allow_signups.sql` | Closing signups is enforced by the app only, not by the database. Then select the hook in Auth > Hooks |
| `20261113000003_backfill_onboarding_completed.sql` | Some early learners may be sent to onboarding again. Read its risk note first |
| `20261113000007_leaderboard_weekly_rpc.sql` | Nothing visible: the app adds the board up itself. No database size alert |
| `20261113000008_drop_duplicate_indexes.sql` | Some storage is wasted |
| `20261124000001_revoke_unused_table_privileges.sql` | Unused table rights stay in place. They cannot be reached through the API |
| `20261027000001_users_username_check.sql` | The username rule is checked by the app only. Run query 1 of its validation file first and fix any row it returns |
| `20261112000002_remove_retired_notification_flags.sql` | Two unused flags stay in the settings row |
| `20261112000001_drop_waitlist_table.sql` | An unused table with names and emails stays. **Deletes data: export it first**, outside the repo |

## 2. Owner checks with no record of being done

- Correction email to the 234 PM Fellows who were told in August to list the award under LinkedIn Experience. Recipients, batches and draft: `git show 65860a1a:docs/ops/phase2-owner-runbook.md`, step (e).
- One restore drill from an encrypted backup ([`ops/restore-drill.md`](ops/restore-drill.md)).
- `validation/20261119_past_exposure_audit.sql`, read-only, run once.
- Supabase Auth: minimum password length 10, Secure password change ON, asymmetric JWT signing keys.
- `RETENTION_DELETE_ENABLED=true` in Vercel, after reading a dry run. Until then cleanup only reports.
- Search Console and Bing Webmaster Tools: verified, sitemap submitted.
- A free outside uptime check on `/api/health` ([`ops/uptime-check.md`](ops/uptime-check.md)). It is the only alert that still works if the database stops.
- Email automations: set `OWNER_SUMMARY_EMAIL` in Vercel, check that `MARKETING_SENDS_PER_RUN` is not set there, then switch the new emails on in the panel one group at a time, each after a dry run ([`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md) section 6).
- Staging: a second free Supabase project, or not. Without one, the signed-in end-to-end tests skip themselves.

## 3. Engineering, when there is a reason

- **Move sessions to `@supabase/ssr`.** No security gain on its own. Steps and risks: `git show 65860a1a:docs/ops/backend-phase3-plan.md`, Plan B.
- **Reminders under quota pressure.** Daily reminders queue at `medium` priority, and one refused by the quota is retried later instead of dropped.
- **An outbox table** for side effects. Only if events are ever lost.
- **Script policy with nonces** (SEC-11), report-only first.

## 4. Product and market ideas, waiting for the owner

None of these is approved. The original test for the credential ideas: if by the end of Q1 2027 Prodily cannot hold about 50 reviewed capstones a month, and no pilot employer would interview from portfolios, stop investing in them.

- Module credentials, and a Practitioner certificate above the current one.
- One short case drill for each module.
- Monthly start groups, study pairs, peer review.
- A placement check to skip modules.
- An opt-in "open to roles" list.
- New content: AI PM track, "Breaking into PM", experimentation, SQL.
- Rewriting the weakest quiz questions.
- Market tests: a campus pilot, a reviewer network, an employer pilot.
- Paid expert review. Needs paid hosting first, because the free plan does not allow commercial use.
