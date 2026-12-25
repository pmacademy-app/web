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
| `/api/cron/daily-reminder` | `30 * * * *` | Review reminders, once per local day |
| `/api/cron/weekly-recap` | `30 * * * *` | Weekly recap at the learner's day and hour (Sunday 18:00 by default) |
| `/api/cron/lifecycle` | `30 * * * *` | Comeback emails and proof nudges, with a 30% holdout |
| `/api/cron/cleanup` | `30 20 * * *` (02:00 IST) | Retention sweep (`lib/retention/policy.ts`). Report-only: it deletes only if the caller posts `{"dryRun": false}` and `RETENTION_DELETE_ENABLED=true` |
| `/api/cron/retry-failed` | manual only | One ordinary queue pass |

The table must match `CRON_JOB_DEFINITIONS` in `apps/web/lib/monitoring/cron-heartbeat.ts`. `eng01-deadman-sql-drift.test.ts` checks the dead-man SQL against the same list, but nothing checks the schedule SQL.

## 3. Other schedules (GitHub Actions)

- `daily-blog.yml` writes the daily blog post ([`ops/daily-blog.md`](ops/daily-blog.md)).
- `db-backup.yml` makes the nightly database backup ([`ops/restore-drill.md`](ops/restore-drill.md)).
