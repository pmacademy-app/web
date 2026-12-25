# Known Issues (Prodily)

Open issues first, then resolved ones in one line each. Older entries describe what was known on the date shown, not a fresh production check. See [`CHANGELOG.md`](CHANGELOG.md).

---

## 1. Open

#### ISSUE-35: Some merged features may still wait on held migrations
- **Status**: 🟡 Code on `main`, database partly applied
- **Description**: several features need SQL from `pending-approval/` run by hand. The November database review, the 70 percent mastery rule and the capstone workspace are applied. The weekly goal SQL (AG-29) is not. The weekly leaderboard RPC (AG-31) and signup hook (AG-12) are not confirmed.
- **Required Action**: check the database and apply what is missing, see [`ROADMAP.md`](ROADMAP.md).

#### ISSUE-23: Signup abuse cleanup (2026-09-06)
- **Status**: 🟠 Mitigated, decisions not recorded
- **Description**: 1,233 automated spam accounts were created on 2026-09-06/07. A read-only check on 2026-10-17 found them gone and signups open again. Incident report: `git show 1dbd2a4^:docs/archive/INCIDENT_2026-09-06_SIGNUP_ABUSE.md`.
- **Required Action**: record who reopened signups and how the accounts were removed, and confirm Turnstile is enforced on signup in production.

#### ISSUE-24: Signup abuse and Brevo failover failure (2026-09-09)
- **Status**: 🟠 Fixed in code (`10a21a5`), not verified in production
- **Description**: the auth hook sent email outside all limits, Brevo's out-of-credit error did not fail over, and the per-IP limit could be spoofed and failed open. Login and update-password limits were added in `09b86d6`.
- **Still open**: `/api/auth/telemetry` is limited per server instance only. The password reset request (`app/(auth)/reset-password/page.tsx`) calls Supabase directly with no app-level limit or CAPTCHA.

#### ISSUE-26: Resend API key prefix in git history
- **Status**: 🟠 Open, rotation not recorded
- **Description**: a 28-character prefix of the production `RESEND_API_KEY` was in a test fixture from `f839ef3` until `4ee9a95` (2026-09-14). The working tree is clean, the history is not.
- **Required Action**: rotate `RESEND_API_KEY` in Vercel and Resend.

#### ISSUE-27: Send Email Hook query-string secret
- **Status**: 🟢 Fixed in code 2026-09-14, post-deploy check not recorded
- **Required Action**: trigger a real signup and password reset, confirm both emails work, and confirm `system_errors` has no new `send_email_hook_auth` rows. If email stops, set the hook to the bare endpoint URL with its `v1,whsec_...` secret. Never paste the hook URI or secret anywhere.

#### ISSUE-29: Concurrent sessions on one branch
- **Status**: 🟠 Open, process only
- **Description**: two sessions on one branch overwrote each other's uncommitted files (2026-09-14/15).
- **Required Action**: give each session its own branch or worktree, and never run a path-wide `git checkout` over files you do not own.

#### ISSUE-31: Governance RPCs executable by the anon role
- **Status**: 🟡 Fixed by `20261017000001_admin_guard_email_and_rpc_grants.sql`, production check not recorded
- **Required Action**: confirm an anon-key call to `is_provider_exhausted` is rejected.

#### ISSUE-01: Resend webhook verification
- **Status**: ⚠️ Needs a production check
- **Required Action**: confirm `https://prodily.app/api/email/webhooks` is set in Resend and `RESEND_WEBHOOK_SECRET` in Vercel.

#### ISSUE-02: Supabase Auth Send Email Hook
- **Status**: ⚠️ Needs a production check
- **Required Action**: confirm the hook URL (`/api/auth/send-email-hook`) in Supabase and `SEND_EMAIL_HOOK_SECRET` in Vercel.

#### ISSUE-04: Email quota label in the admin console
- **Status**: 🟡 Open, belongs to the admin console repository
- **Description**: "Daily Email Quota Usage" counts only optional queued email, while the Resend dashboard counts all sends. The two look like the same number.

#### ISSUE-06: Custom session bridge instead of `@supabase/ssr`
- **Status**: ⚪ Architectural debt
- **Description**: sessions use `sb-access-token` and `sb-refresh-token` cookies through `proxy.ts`, `AuthStateListener.tsx` and `/api/auth/session`.
- **Planned**: move to `@supabase/ssr`.

---

## 2. Deferred Items (audited 2026-09-08)

| # | Item | State |
|---|---|---|
| D-01 | No circuit breaker on provider failover | Deferred. Failover is limited to one try on the second provider. Revisit on a double outage, a daily quota above about 1,000, or a third provider |
| D-02 | Admin routes returned raw `err.message` | Fixed: `adminErrorMessage()` in `lib/errors/api-response.ts` redacts |
| D-03 | Client-side alert filters | Retained. Screen is now in the admin console repository |
| D-04 | Two UI error colour families (`destructive` and `danger`) | Deferred. `danger` tokens are still used in several pages and components |
| D-05 | Unused settings fields in `lib/settings/types.ts` | Retained, harmless |
| D-06 | `retry-failed` and `cleanup` cron routes | Cleanup now runs a retention sweep (report-only by default). `retry-failed` is manual only and does the same work as `process-email-queue` |
| D-07 | Daily quota key timezone | Fixed: the quota day is the UTC day |
| D-08 | Two email send paths (`lib/email.ts` and the provider classes) | Deferred. Revisit if a third provider is added |

---

## 3. Resolved

| ID | Title | Date | Fix |
|---|---|---|---|
| ISSUE-03 | GitHub Actions production cron | 2026-11-20 | Replaced by Supabase `pg_cron`; the workflow is manual only |
| ISSUE-05 | Admin production email dispatch | | Built; the screen is now in the admin console repository |
| ISSUE-07 | Onboarding not linked to learning path | | Dashboard shows a personalized path |
| ISSUE-08 | GA4 learning events | | Event helpers in `lib/analytics.ts` |
| ISSUE-09 | Notification events never dispatched | | Events registered and dispatched |
| ISSUE-10 | Stale database types | | `types/database.ts` synced |
| ISSUE-11 | Glossary redirect in sitemap | | Redirecting entry removed |
| ISSUE-12 | Streak freeze copy | | Explanation added to the streak card |
| ISSUE-13 | Capstone submit to portfolio | | Submitted capstones show on the public portfolio |
| ISSUE-14 | Leaderboard tiers and console | | Tiers added in `lib/leaderboard/leaderboard.ts` |
| ISSUE-15 | Add friend failed for usernames | | Query picks the `id` or `username` column |
| ISSUE-16 | Email-change redirect | | Lands on `/email-verified` |
| ISSUE-17 | Automatic portfolio verification | | Rules in [`PORTFOLIO.md`](PORTFOLIO.md) |
| ISSUE-18 | Portfolio OG card brand | | Uses the light theme tokens |
| ISSUE-19 | Email template variable tooling | | Added; the editor is now in the admin console repository |
| ISSUE-20 | XP source chart showed only "Other" | September 2026 | Reads `source_type` |
| ISSUE-21 | Cleanup cron did nothing | | Runs the sweep in `lib/retention/` |
| ISSUE-22 | Dead email quota settings | September 2026 | Wired or removed |
| ISSUE-23 | Badges not awarded on lesson completion (ID reused) | December 2026 | Lesson completion and perfect quizzes award them; backfilled on 2026-12-23 |
| ISSUE-25 | Next.js critical advisories | 2026-09-14 | Upgraded `next` |
| ISSUE-28 | Build rewrites lesson files (withdrawn) | 2026-09-15 | False alarm, a second session was editing lessons |
| ISSUE-30 | Admin guard trusted editable `users.email` | | `20261017000001` blocks learner writes to `users.email` |
| ISSUE-32 | Admin access from an env email list | | Admin status is `users.is_admin` only |
| ISSUE-33 | No cron scheduler running | 2026-11-20 | Owner confirmed the `pg_cron` jobs are active |
| ISSUE-34 | Learners could write their `users` row | 2026-11-21 | `20261027000002_lock_public_users.sql` applied by hand |
