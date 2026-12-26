# Deployment & Infrastructure Guide: Prodily

**Repository:** `prodily-monorepo` (app code at `apps/web/`)
**Last Updated:** December 25, 2026

---

## 1. Production Hosting & Build Configuration

- **Hosting Platform**: Vercel Serverless Platform.
- **Framework & Runtime**: Next.js 16.4.6 App Router on Node 24 (Node.js runtime for API Route Handlers).
- **Old address**: keep the 308 redirects from `prodily.adityagangwani.me` in Vercel. Certificates and emails sent before the move link to it.
- **Build Engine**: Next.js Turbopack compiler engine.
- **Vercel Root Directory**: `apps/web` (configured in Vercel Dashboard).
- **Vercel Config**: Single `apps/web/vercel.json` (`{ "framework": "nextjs" }`). No root-level `vercel.json`.
- **Build Pipeline (`npm run build`)**: `content:build` compiles the 90 Markdown lessons, their Mermaid diagrams (static SVG) and the search index (`content/dist/search-index.json`, served by `GET /api/search-index`), then `next build` type-checks and builds the app.
- **CI Pipeline (`.github/workflows/ci.yml`)**: runs on every PR and push to `main`. It audits dependencies and secrets, validates and tests the app and builds it. On `main` it then applies database migrations and deploys to Vercel (§8).

---

## 2. Environment Variables Reference

| Variable Name | Exposure | Description / Required Format |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public (Client + Server) | Canonical URL (`https://prodily.app`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client + Server) | Supabase project URL (`https://<id>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client + Server) | Supabase anon JWT public key |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Public (Client) | Google Analytics 4 measurement ID; when unset, `<GoogleAnalytics>` is not rendered |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Supabase service-role JWT secret key |
| `PRIMARY_EMAIL_PROVIDER` | **Server Only** | `brevo` or `resend` — selects the primary outbound provider (see [`INTEGRATIONS.md`](INTEGRATIONS.md)) |
| `BREVO_API_KEY` | **Server Only** | Brevo (formerly Sendinblue) transactional API key |
| `BREVO_FROM_EMAIL` | **Server Only** | Verified Brevo sender email |
| `BREVO_WEBHOOK_SECRET` | **Server Only** | Shared secret verifying Brevo webhook calls (plain header compare, not HMAC) |
| `RESEND_API_KEY` | **Server Only** | Resend API key (`re_...`) |
| `RESEND_FROM_EMAIL` | **Server Only** | Verified Resend sender (production: `Team Prodily <hello@mail.prodily.app>`, see [`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md)) |
| `RESEND_WEBHOOK_SECRET` | **Server Only** | Svix webhook secret (`whsec_...`) |
| `SEND_EMAIL_HOOK_SECRET` | **Server Only** | Secret verifying Supabase Auth Send Email Hook calls |
| `CRON_SECRET` | **Server Only** | Bearer secret for the `/api/cron/*` routes. Used by Supabase pg_cron (Vault secret `cron_secret`, see §7), manual GitHub Actions runs and the admin console. Rotate all together |
| `SESSION_HANDOFF_SECRET` | **Server Only** | Optional. Key material for the sign-in handoff between the two addresses. Falls back to the service-role key |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public (Client + Server) | Cloudflare Turnstile site key. **Required for a production build** — it is inlined into the client bundle at build time, so `next.config.ts` fails the build when it is absent (see [`SECURITY.md`](SECURITY.md)) |
| `TURNSTILE_SECRET_KEY` | **Server Only** | Cloudflare Turnstile secret used for the server-side Siteverify call. Never prefix with `NEXT_PUBLIC_`; when missing in production the signup and resend-verification routes fail closed |
| `INTERNAL_REVALIDATE_SECRET` | **Server Only** | Bearer secret the admin console (separate repository) sends to `POST /api/internal/revalidate` to drop learner caches after an admin write. Set the same value on both apps. Unset in production means the endpoint refuses every call |
| `OWNER_SUMMARY_EMAIL` | **Server Only** | Optional. Where the owner's daily summary goes. Unset: no summary is sent |
| `ADMIN_SITE_URL` | **Server Only** | Optional. Base URL of the admin console host (for example `https://admin.prodily.app`). Only the owner summary email and admin alerts link there. `/admin` on the learner hosts always returns 404 |
| `DEV_TURNSTILE_BYPASS` | **Server Only** (local dev) | Optional. `true` skips Turnstile verification. Ignored whenever `NODE_ENV=production`, so it cannot weaken a deployed environment. Do **not** set it in Vercel |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | Public (Client + Server) | Google sign-in flag. Only the exact string `true` enables it; default `false`. **Inlined at build time**, so a change needs a redeploy, not a restart. While off, the button is hidden and `/api/auth/google` returns 404. See §5 |
| `OAUTH_STATE_SECRET` | **Server Only** | At least 32 random characters (`openssl rand -base64 48`). HMAC key for the signed Google intent cookie. Never prefix with `NEXT_PUBLIC_`. With the flag on and this missing or short, Google sign-in fails closed (`/login?error=oauth_unavailable`). See §5 |
| `QUIZ_RECEIPT_SECRET` | **Server Only** | Random string of at least 32 bytes (`openssl rand -base64 48`). HMAC key that signs quiz check receipts so the quiz submit scores each checked answer as checked. Never prefix with `NEXT_PUBLIC_`. When unset (or shorter than 32 characters) receipts are off and quiz scoring is unchanged; one warning is logged per process. See [`API_CONTRACT.md`](API_CONTRACT.md) section 4 |
| `RECUT_EXPERIMENT_ENABLED` | **Server Only** | Phase 4 Core lesson recut kill switch (`lib/academy/experiment.ts`). **ON when unset** (owner decision D5, not an experiment). Set to `false` to turn it off for everyone |
| `RECUT_EXPERIMENT_TREATMENT_PCT` | **Server Only** | Optional treatment share 0-100 (default 100, everyone). Leave unset; a value below 100 turns the recut back into a split |
| `MODULE_ENTRY_UNLOCK_ENABLED` | **Server Only** | Phase 6 module-entry unlock kill switch (`lib/academy/module-entry-unlock.ts`). **ON when unset** (owner decision D5, not an experiment). Set to `false` to restore the global-sequential lock for everyone |
| `MODULE_ENTRY_UNLOCK_TREATMENT_PCT` | **Server Only** | Optional treatment share 0-100 (default 100, everyone). Leave unset |
| `MODULE_ENTRY_UNLOCK_COHORT_START` | **Server Only** | Optional ISO date; only learners created on/after it get the unlock. Leave unset so it applies to everyone |
| `CAPSTONE_THRESHOLD_EXPERIMENT_ENABLED` | **Server Only** | Phase 7 cohort flag (`lib/capstone-threshold-experiment.ts`), enforced server-side in `lib/capstones/capstones-db.ts`. **Defaults to control (8-of-10)** when unset/`false`. Enabling needs product sign-off (ADR-009). Leave unset to keep OFF |
| `CAPSTONE_THRESHOLD_TREATMENT_PCT` | **Server Only** | Optional treatment share within the cohort, 0–100 (default 100). No effect while off |
| `CAPSTONE_THRESHOLD_TREATMENT_LESSONS` | **Server Only** | Optional treatment gate, clamped 1–8 (default 4). A value above 8 is refused. No effect while off |
| `CAPSTONE_THRESHOLD_COHORT_START` | **Server Only** | Optional ISO date; new-signup cohort gate. Unset = no gate. Set before enabling |
| `RETENTION_DELETE_ENABLED` | **Server Only** | Optional. Retention cron stays **dry-run** unless set to `true`. Leave unset to prevent hard deletes |
| `ALERT_WEBHOOK_URL` | **Server Only** | Optional. Out-of-band critical-incident webhook. Unset = no out-of-band alerts |
| `QUEUE_DISPATCH_CONCURRENCY` | **Server Only** | Optional. Notification-queue dispatch concurrency (default 5) |
| `TRUSTED_PROXY_HOP_COUNT` | **Server Only** | Optional. Trusted proxy hops for client-IP resolution (default 0). Raise only if real infra is added in front of Vercel |
| `CAMPAIGN_FROM_EMAIL` / `CAMPAIGN_REPLY_TO_EMAIL` | **Server Only** | Optional campaign sender overrides; fall back to built-in defaults |
| `BREVO_SIMULATE` / `RESEND_SIMULATE` | **Server Only** (local dev) | Optional. `true` logs instead of sending. Leave unset in production |

**Not an env var:** `IN_APP_NOTIFICATIONS_ENABLED` is a **database-backed feature flag** (`system_settings.feature_flags`, default **ON**), an admin toggles it in the admin console. It governs all in-app notifications. Do not add it to `.env.*`. **Do not set `REDIS_URL`**: Prodily uses Postgres for rate limits and the email queue; Redis is intentionally not a dependency.

`ADMIN_EMAILS` was removed; see §2.1.

> **Never commit real values.** `.env.example` carries names and formats only; the
> production values live in the Vercel project environment. `TURNSTILE_SECRET_KEY` in
> particular must never appear in repository files or in any client bundle.

> **CI builds.** Because `next.config.ts` refuses to build without
> `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, the `build-and-validate` job in
> [`ci.yml`](../.github/workflows/ci.yml) supplies Cloudflare's published always-pass
> **test** keys when the corresponding repository secrets are unset. CI produces a
> verification build that is never served, so it does not need the real keys — but the
> guard still applies to it, which is why the fallback exists rather than an exemption.
> If you add the real values as repository secrets they take precedence automatically.

### 2.0 Admin console moved

The admin console (the `/admin` pages, `/api/admin/*` and their components and services) now
lives in its own repository and deploys to its own host. This learner app keeps no admin UI or
admin API. What connects the two:

- The admin app calls the learner cron routes with `Authorization: Bearer <CRON_SECRET>`
  (`POST /api/cron/<name>`); those routes accept only the cron secret now.
- The admin app calls `POST /api/internal/revalidate` with
  `Authorization: Bearer <INTERNAL_REVALIDATE_SECRET>` to invalidate learner caches. Only the
  tags `system_settings`, `leaderboard`, `testimonials` and the learner paths listed in
  `apps/web/lib/internal/revalidate-allowlist.ts` are accepted.
- `ADMIN_SITE_URL` is used for the links in the owner summary email and admin alerts. `/admin` on
  this app returns 404 and never redirects.

Both apps share the same Supabase project, so no migration is involved. The steps below that
mention `/admin` happen on the admin host.

### 2.1 Admin access (database flag, not an env var)

`ADMIN_EMAILS` is **no longer used**. Admin status comes only from `public.users.is_admin`
(the proxy also trusts the server-signed `app_metadata.is_admin` claim). You can remove
`ADMIN_EMAILS` from the Vercel environment after the step below; leaving it set does nothing.

**Backfill step, run once BEFORE deploying the admin-by-flag change.** Use the owner-only
snippet
[`supabase/migrations/pending-approval/admin_backfill_from_admin_emails.sql`](../supabase/migrations/pending-approval/admin_backfill_from_admin_emails.sql)
in the Supabase SQL editor (staging first if you can). Never move it into
`supabase/migrations/` and never commit real addresses or ids. Run one step at a time (select
the step, run the selection). Full steps:
[`pending-approval/README.md`](../supabase/migrations/pending-approval/README.md).

1. **Review candidates.** Paste the addresses from the current `ADMIN_EMAILS` value in Vercel
   into STEP 1 (read-only) and run it. Email verification is off and login auto-confirms, so
   a confirmed address proves nothing: decide which accounts are genuinely yours from
   `created_at`, `last_sign_in_at` and `provider`.
2. **Paste UUIDs.** Copy the `user_id` of each verified account into STEP 2 and STEP 3. The
   snippet promotes by id only, never by email, and refuses to run with the placeholder id.
3. **Dry run.** Run STEP 2 (read-only preview of the resulting roster), then STEP 3 as
   shipped. STEP 3 ends with `ROLLBACK;`, so it changes nothing.
4. **COMMIT.** When the preview is exactly right, change STEP 3's final `ROLLBACK;` to
   `COMMIT;`, run it again, then run STEP 4 and check the final roster.
5. Deploy. After deploy, sign in to the admin console with each admin account to confirm access.

From then on, an admin grants or removes admin access in the admin console. An account with
`is_admin = true` must be demoted before it can be deleted.

**Recovery if no admin is left.** If every admin ends up demoted (or the backfill was
skipped), nobody can reach the console to fix it. Restore one account from the Supabase SQL
editor, which runs as `postgres` and is allowed past the privileged-column trigger:

```sql
UPDATE public.users SET is_admin = true WHERE id = '<uuid>';
```

Look up the id first (`SELECT id, email, created_at, last_sign_in_at FROM auth.users WHERE
lower(email) = lower('<your email>');`) and make sure the account is genuinely yours.

---

## 3. Feature flags in production

| Variable | Required? | Recommended production value/state | Why |
|---|---|---|---|
| Legal `NEXT_PUBLIC_LEGAL_*`, grievance | Recommended before public launch | Set to the confirmed operator identity | Legal pages otherwise show "not registered" wording |
| `RECUT_EXPERIMENT_ENABLED` | No | **unset** (or `true`) | Phase 4 Core lesson recut ON for everyone (D5); `false` is the kill switch |
| `RECUT_EXPERIMENT_TREATMENT_PCT` | No | **unset** | Default 100 (everyone). Remove any old `50` value, or half of learners stay on the full lesson |
| `MODULE_ENTRY_UNLOCK_ENABLED` | No | **unset** (or `true`) | Phase 6 module-entry unlock ON for everyone (D5); `false` is the kill switch |
| `MODULE_ENTRY_UNLOCK_TREATMENT_PCT` / `MODULE_ENTRY_UNLOCK_COHORT_START` | No | **unset** | Defaults give everyone the unlock |
| `CAPSTONE_THRESHOLD_EXPERIMENT_ENABLED` | No | **unset / `false`** | Keeps Phase 7 gate at 8-of-10 (control); enabling needs product sign-off |
| `CAPSTONE_THRESHOLD_TREATMENT_LESSONS` | No | unset (default 4) | No effect while the flag is off |
| `IN_APP_NOTIFICATIONS_ENABLED` (feature flag, not env) | n/a | **ON** (default) | Required for the `capstone.reviewed` notification to be written |
| `RETENTION_DELETE_ENABLED` | No | **unset / `false`** | Retention cron stays dry-run |
| `REDIS_URL` | No | **do not set** | Postgres-backed by design |

Do not enable the Phase 7 capstone-threshold experiment as part of a deploy. It needs product sign-off ([ADR-009](decisions/ADR-009-phase-7-make-payoff-visible.md)).

---

## 4. Supabase Send Email hook

The hook is enabled and points to `https://prodily.app/api/auth/send-email-hook`, signed with `SEND_EMAIL_HOOK_SECRET`. Still to record: after the September 2026 hook change, trigger one real signup and password reset and check that both emails arrive ([`ISSUES_KNOWN.md`](ISSUES_KNOWN.md) ISSUE-27).

---

## 5. Google sign-in ("Continue with Google")

The code ships **off**. Nothing changes for users until the flag is turned on.

> **Before Production:** apply migration `20261020000001` (provider and consent column
> guard) and run its validation script on staging. Check that in-app notifications are
> on, because the Google link takeover defence notifies the owner in-app
> (see [`SECURITY.md`](SECURITY.md) §3b).

### 5.1 Variables

- `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`: `true` to enable, anything else is off (`.env.example` ships `false`). It is a `NEXT_PUBLIC_` variable, so Next **inlines it at build time** into both the client bundle and server code. Changing it in Vercel does nothing until you **redeploy** (trigger a new build).
- `OAUTH_STATE_SECRET`: **server only**, at least 32 random characters. Generate with `openssl rand -base64 48`. Use a different value per environment (Preview and Production). Rotating it only invalidates Google sign-ins that are in flight (the signed cookie lives 10 minutes).
- Supabase holds the Google client id and secret (dashboard, below). They are not app env vars. For local Supabase, `supabase/config.toml` reads `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` and keeps `[auth.external.google] enabled = false`.

### 5.2 Google Cloud console

1. APIs & Services > OAuth consent screen: app name Prodily, support email, links to `https://prodily.app/privacy` and `https://prodily.app/terms`, scopes `openid`, `email`, `profile` only. Publish the app (Testing mode only allows listed test users).
2. APIs & Services > Credentials > Create OAuth client ID > **Web application**.
   - Authorized JavaScript origins: not needed. This is a server-side redirect flow, so leave it empty.
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` (the Supabase callback, not the app's). Local: `http://127.0.0.1:54321/auth/v1/callback`.
3. Copy the client id and secret into Supabase (next step). Do not put them in the repo.

### 5.3 Supabase dashboard

1. Authentication > Sign In / Providers > Google: enable, paste the client id and secret, save.
2. Authentication > URL Configuration > Redirect URLs. The app sends Google users back to `/api/auth/callback` on the origin they started from (`redirectTo` has no query string; `next`, consent and referral travel in the signed cookie). Supabase only redirects to URLs on this allowlist, so add each origin with the **`/api/auth/callback**` wildcard**. The wildcard keeps the entry valid if the callback ever gains a query string or trailing path, so nobody has to remember to update the dashboard:
   - `https://prodily.app/api/auth/callback**`
   - Vercel Preview deployments get a new hostname each time, so use a glob: `https://*-<team-slug>.vercel.app/**`
   - local: `http://localhost:3000/api/auth/callback**` and `http://127.0.0.1:3000/api/auth/callback**`

   Without a matching entry, Supabase falls back to the Site URL and the sign-in lands on the homepage with no session.
3. Leave "Confirm email" as it is. Google addresses arrive verified, and Supabase links a Google identity to an existing account with the same verified email.

### 5.4 Rollout order

1. **Merge with the flag OFF.** The deploy is inert: no button, `/api/auth/google` returns 404, and the consent gate only affects Google accounts (there are none yet).
2. Set `OAUTH_STATE_SECRET` in Vercel for Preview and Production.
3. Complete §5.2 and §5.3 (provider enabled, redirect URLs with the wildcard).
4. **Preview first:** set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` for the Preview environment only and redeploy the preview. Check:
   - signup: the Google button stays disabled until both boxes are ticked; a new account lands on the dashboard with consent recorded;
   - login with a new Google account: lands on `/signup/complete-consent`; "Agree and Continue" records consent; "Cancel and delete my new account" removes the fresh account and returns to `/login?error=consent_declined`;
   - login with Google for an existing password user: same account, no gate, consent untouched;
   - cancelling at Google returns to `/login?error=oauth_cancelled`;
   - Settings > Security for a Google-only account shows "Managed by Google".
5. **Then Production**, once the "Before Production" checks above are done: set the flag to `true` for Production and redeploy. Smoke-test one sign-in.
6. **Rollback:** set the flag back to `false` and redeploy. Google-only users then cannot sign in until it is re-enabled, but they can set a password through the reset password page and use email login.

---

## 6. Function region (PR-09, ENG-02)

Functions run in `bom1`, pinned in `apps/web/vercel.json`, next to the database. Before that the audit saw `x-vercel-id: bom1::iad1::...` on production `/api/health` and 216 to 886 ms for a one-row query.

**Recorded values (owner to fill in):**

| Item | Value |
|---|---|
| Supabase region (Project Settings > General) | `ap-south-1` (Mumbai) |
| Vercel function region | `bom1` (pinned in `apps/web/vercel.json`) |
| `/api/health` median before | `TO MEASURE` |
| `/api/health` median after | `TO MEASURE` |
| Date changed | `TO FILL` |

Nearest Vercel region for common Supabase regions: `ap-south-1` > `bom1`, `ap-southeast-1` > `sin1`, `us-east-1` > `iad1`, `eu-central-1` > `fra1`, `eu-west-2` > `lhr1`.

**Steps**

1. Confirm the Supabase region in Project Settings > General.
2. Measure (15 samples; the 8th sorted value is the median):
   ```bash
   for i in $(seq 1 15); do curl -s -o /dev/null -w '%{time_total}\n' https://prodily.app/api/health; done | sort -n | sed -n 8p
   curl -sI https://prodily.app/api/health | grep -i x-vercel-id
   ```
   The JSON body also reports `services.database.latencyMs`. The second segment of `x-vercel-id` should be `bom1`.
3. Record the numbers in the table above.

Rollback: change `regions` in `apps/web/vercel.json` and redeploy.

---

## 7. pg_cron scheduler (ENG-01)

Supabase `pg_cron` + `pg_net` call the `/api/cron/*` routes. The schedule is in [`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md). The migration [`20261024000003_schedule_cron_jobs_pg_cron.sql`](../supabase/migrations/pending-approval/20261024000003_schedule_cron_jobs_pg_cron.sql) was applied by hand and stays in `pending-approval/`. It needs two Vault secrets (Integrations > Vault): `cron_secret`, the same value as `CRON_SECRET` in Vercel Production, and `site_url` (`https://prodily.app`, no path).

**Rotate `CRON_SECRET`:** update Vercel, the Vault `cron_secret`, the GitHub secret and the admin console together. The jobs read the Vault value on every run.

**Pause:** `SELECT cron.alter_job(jobid, active := false) FROM cron.job WHERE jobname LIKE 'prodily-%';`

**Remove:** run [`rollback/20261024000003_schedule_cron_jobs_pg_cron.down.sql`](../supabase/migrations/pending-approval/rollback/20261024000003_schedule_cron_jobs_pg_cron.down.sql). Nothing else runs the jobs on a schedule after that.

**Housekeeping:** clear old run rows now and then: `DELETE FROM cron.job_run_details WHERE end_time < now() - interval '14 days';`

---

## 8. Release Order: Database Migrations Before Application Deployment (ENG-06 / AG-07)

To prevent new code from running against an unmigrated schema, production deployments follow a strict, coordinated order:

1. **GitHub Actions on `main`:**
   - Job `deploy-supabase` runs first and applies all pending migrations in `supabase/migrations/` to the production database via the pinned Supabase CLI.
   - Job `deploy-vercel` runs only after `deploy-supabase` completes successfully (`needs: [deploy-supabase]`).
   - The Vercel CLI pulls environment configuration, prebuilds production artifacts (`vercel build --prod`), and deploys prebuilt assets (`vercel deploy --prebuilt --prod`).
   - The job verifies deployment health by curling `https://prodily.app/api/health`.

2. **Vercel Git Integration (`apps/web/vercel.json`):**
   - Automatic Git-triggered production deployment for `main` is disabled:
     ```json
     "git": {
       "deploymentEnabled": {
         "main": false
       }
     }
     ```
   - Pull request preview deployments remain enabled.

3. **Required repository secrets:**
   - Vercel dashboard > Account Settings > Tokens: create a personal access token.
   - Obtain `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` from project settings or `.vercel/project.json`.
   - GitHub repository > Settings > Secrets and variables > Actions: add the three secrets:
     - `VERCEL_TOKEN`
     - `VERCEL_ORG_ID`
     - `VERCEL_PROJECT_ID`

4. **Rollback Procedure:**
   - If an application deployment needs to be rolled back immediately, open the Vercel dashboard > Deployments, find the previous known-good deployment, and promote it to production.
   - If a database migration must also be rolled back, execute the corresponding `.down.sql` script in `supabase/migrations/pending-approval/rollback/` via the Supabase SQL Editor.

---

## 9. Nightly Database Backups and Restore Drills (ENG-07 / AG-08)

Because the free Supabase tier does not provide automated downloadable daily backups, database resilience is maintained through a zero-cost scheduled backup workflow:

1. **Workflow (`.github/workflows/db-backup.yml`):**
   - **Schedule**: Nightly at 21:30 UTC (03:00 IST, off-peak hours in India), plus on-demand `workflow_dispatch`.
   - **Dumps**: Dumps roles, schema, and table data using the pinned Supabase CLI.
   - **Encryption**: Packages the SQL dumps and encrypts them with AES256 symmetric encryption via GnuPG using the `BACKUP_ENCRYPTION_KEY` secret. Unencrypted SQL files are scrubbed before upload.
   - **Retention**: Uploads the encrypted archive (`prodily_db_backup_<timestamp>.tar.gz.gpg`) to GitHub Actions Artifacts with a 30-day retention period.

2. **Required Repository Secrets:**
   - `BACKUP_ENCRYPTION_KEY`: Symmetric key held only by the owner in a secure password manager.
   - `SUPABASE_DB_PASSWORD`: Production database user password.
   - `SUPABASE_PROJECT_ID`: Supabase project reference ID.

3. **Restore Drill Runbook:**
   - Full instructions for downloading, decrypting, and test-restoring an archive into a local Supabase instance are detailed in [`docs/ops/restore-drill.md`](ops/restore-drill.md).


