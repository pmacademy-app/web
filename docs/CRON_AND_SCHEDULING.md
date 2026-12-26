# Scheduled Jobs (Prodily)

Code lives in `apps/web/`.

## 1. How jobs run

- **Scheduler:** `pg_cron` and `pg_net` in Supabase call the routes with `POST`. Vercel Cron is not used.
- **Setup:** `supabase/migrations/pending-approval/20261024000003_schedule_cron_jobs_pg_cron.sql`, applied by hand. It reads `cron_secret` and `site_url` from Supabase Vault.
- **Dead-man check:** `pending-approval/20261030000001_cron_heartbeat_deadman.sql`, applied by hand. It alerts when heartbeats go stale. It runs inside the database, so it cannot fire if `pg_cron` or the database stops. An external uptime check is optional ([`ROADMAP.md`](ROADMAP.md) section 2.5).
- **Manual runs:** `.github/workflows/notification-scheduler.yml` (`workflow_dispatch` only). `job_to_run` is `queue`, `broadcasts`, `retry`, `daily`, `weekly`, `lifecycle`, `cleanup` or `all` (`all` skips `retry`). The target is the `PRODUCTION_SITE_URL` or `APP_URL` secret, else `https://prodily.app`.
- **Auth:** `Authorization: Bearer <CRON_SECRET>` only. The admin console uses the same secret. Anything else gets 401.
- **Time:** schedules are UTC. Reminders, recaps and lifecycle emails run hourly and check each learner's local preferred hour.

## 2. Schedule (UTC)

| Route (`POST`) | Schedule | What it does |
|---|---|---|
| `/api/cron/process-email-queue` | `*/5 * * * *` | Sends pending and retrying rows in `email_queue` |
| `/api/cron/process-broadcasts` | `*/5 * * * *` | Sends due broadcasts, publishes due announcements |
| `/api/cron/daily-reminder` | `30 * * * *` | Review reminders, once per local day, from the learner's hour (9 AM by default; India time if no timezone was captured) |
| `/api/cron/weekly-recap` | `30 * * * *` | Weekly recap to everybody at the day and hour set in the admin panel (Monday 03:00 UTC by default) |
| `/api/cron/lifecycle` | `30 * * * *` | Owner summary (03:00 to 06:59 UTC), then lifecycle emails (comeback, follow-ups, weekly email to quiet learners, the 8 PM streak at risk and freeze emails), proof nudges and the freeze and weekly goal in-app notes. One lifecycle email per learner per run. `?dryRun=true` only counts |
| `/api/cron/cleanup` | `30 20 * * *` (02:00 IST) | Retention sweep (`lib/retention/policy.ts`). It deletes when `RETENTION_DELETE_ENABLED=true`, unless the caller posts `{"dryRun": true}`. Otherwise it only reports |
| `/api/cron/retry-failed` | manual only | One ordinary queue pass |

Per-learner rules in the two jobs above (limits: `lib/notifications/frequency-cap.ts`):

- A learner over the email limit is left out, with no `email_queue` or skipped-event row. If the email history cannot be read, that page of learners gets nothing this run.
- The recap counts against the limit of 3 regular emails in 7 days: a learner who already got 3 does not get it, by design.
- A reminder that has not gone out by the learner's local midnight is dropped.
- No morning reminder for a streak of 3 or more, last studied yesterday, no freeze, while the streak at risk email is on.
- No reminder on recap day, while the recap is on, for a learner who studied in the last 7 days. On other days such a learner gets at most 2 reminders or other regular emails in 7 days, so the recap still fits the limit of 3.

The table must match `CRON_JOB_DEFINITIONS` in `apps/web/lib/monitoring/cron-heartbeat.ts`. `eng01-deadman-sql-drift.test.ts` checks the dead-man SQL against the same list, but nothing checks the schedule SQL.

## 3. Other schedules (GitHub Actions)

- `daily-blog.yml` writes the daily blog post ([`ops/daily-blog.md`](ops/daily-blog.md)).
- `db-backup.yml` makes the nightly database backup ([`ops/restore-drill.md`](ops/restore-drill.md)).
