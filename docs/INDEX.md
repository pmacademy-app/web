# Documentation index

**Updated:** 2026-12-25

App code is in `apps/web`. The admin console has its own repository (`prodily-admin`) with its own README. To run the app, start with the [root README](../README.md). To work on it with a coding agent, start with [`AGENTS.md`](../AGENTS.md).

When two sources disagree, trust them in this order: production, the code, the migrations, the tests, these docs.

## Start here

| Doc | What it covers |
|---|---|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the system fits together, folders, main flows |
| [`RULES.md`](RULES.md) | Rules for code, claims, secrets and email |
| [`MEMORY.md`](MEMORY.md) | Decisions and data rules that must not change |
| [`ROADMAP.md`](ROADMAP.md) | What is left to do |
| [`ISSUES_KNOWN.md`](ISSUES_KNOWN.md) | Open and fixed bugs, by ID |
| [`CHANGELOG.md`](CHANGELOG.md) | What shipped and when |
| [`PRD.md`](PRD.md) | What the product is and who it is for |

## Reference

| Doc | What it covers |
|---|---|
| [`API_CONTRACT.md`](API_CONTRACT.md) | List pagination and API versioning |
| [`AUTHENTICATION.md`](AUTHENTICATION.md) | Sign-up, login, Google, sessions |
| [`CONTENT_SYSTEM.md`](CONTENT_SYSTEM.md) | Lessons, glossary, the content compiler, search index |
| [`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md) | Scheduled jobs in Supabase pg_cron |
| [`DATABASE.md`](DATABASE.md) | Tables, access rules, migrations |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Vercel, environment variables, how the two apps connect |
| [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) | Colours, type, components |
| [`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md) | Queue, sending lanes, limits, templates |
| [`ERROR_MONITORING.md`](ERROR_MONITORING.md) | How errors are recorded and alerted |
| [`INTEGRATIONS.md`](INTEGRATIONS.md) | Outside services |
| [`LEADERBOARD.md`](LEADERBOARD.md) | Ranking, cohorts, friends |
| [`NOTIFICATIONS.md`](NOTIFICATIONS.md) | In-app notifications and preferences |
| [`OBSERVABILITY.md`](OBSERVABILITY.md) | Metrics and health |
| [`PORTFOLIO.md`](PORTFOLIO.md) | Public portfolio, PM Fellow rules, certificates |
| [`SECURITY.md`](SECURITY.md) | Access control, threat model, security events |
| [`TESTING.md`](TESTING.md) | Test suites and CI |
| [`USER_SYSTEM.md`](USER_SYSTEM.md) | Progress, XP, streaks, badges, referrals |
| [`decisions/`](decisions/) | Architecture decision records. Never deleted, only superseded |

## Runbooks and records

| Doc | What it covers |
|---|---|
| [`ops/daily-blog.md`](ops/daily-blog.md) | The daily blog job: schedule, checks, how to pause it |
| [`ops/dashboard-subdomain-plan.md`](ops/dashboard-subdomain-plan.md) | How `dashboard.prodily.app` works and how to roll it back |
| [`ops/restore-drill.md`](ops/restore-drill.md) | Restoring a database backup |
| [`ops/uptime-check.md`](ops/uptime-check.md) | An outside monitor on `/api/health` |
| [`pending-approval/README.md`](../supabase/migrations/pending-approval/README.md) | Hand-run migrations: which are applied, how to run or undo each |
| [`BASELINE_QUERIES.md`](BASELINE_QUERIES.md) | Read-only SQL behind the activation report |
| [`MARKETING_EMAIL_HISTORY.md`](MARKETING_EMAIL_HISTORY.md) | Past marketing emails |
