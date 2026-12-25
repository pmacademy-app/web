# Error Monitoring and Alerting (Prodily)

Code lives in `apps/web/`. Failures are recorded in `system_errors` by `lib/monitoring/logger.ts`. An admin reads, acknowledges and resolves them in the admin console.

## 1. Writing an incident

- `logErrorReport(report)`: use this for new code. It takes an `ErrorReport` (`lib/monitoring/error-taxonomy.ts`).
- `logSystemError(options)`: the older signature, still supported.

| Field | Values |
|---|---|
| `domain` | `email`, `auth`, `queue`, `admin`, `db`, `webhook`, `cron`, `api` |
| `kind` | `provider_quota`, `provider_outage`, `provider_timeout`, `provider_rejected`, `config_missing`, `auth_failed`, `db_unavailable`, `validation`, `unexpected` |
| `retryability` | `auto_retrying`, `manual_retry`, `terminal` |
| `severity` | `critical`, `error`, `warning`, derived from `kind`, never passed in |

Keep `summary` a fixed sentence. Put ids in `subject`, or every occurrence becomes a new incident.

## 2. Redaction

`lib/monitoring/redaction.ts` is the one implementation, used for messages, `details` and `apiError()` output. It redacts by value shape and by key name: provider keys, webhook secrets, JWTs, database credentials, auth and cookie headers, session and one-time tokens, passwords. Emails are masked. See [ADR-005](decisions/ADR-005-sensitive-data-redaction.md).

## 3. Grouping and alerts

- The fingerprint is `domain:kind:operation:summary`, with ids, emails and timestamps removed.
- A repeat within 15 minutes of the last one raises `occurrence_count`.
- An acknowledged incident keeps counting repeats for 7 days, or 24 hours if critical.
- A repeat after `resolved` opens a new row with `details.regression = true`.
- Critical incidents alert admins at most once per fingerprint per hour. `ALERT_WEBHOOK_URL` adds an out-of-band alert.
- `system_settings` key `monitoring_ignored_fingerprints` (written by the admin console) records but never alerts.

## 4. Contract with the admin console

Both repositories read and write these rows.

- `details.app` (`web` here), `details.runtime` (`server` or `client`), `details.release` (first 12 characters of the commit) and `details.stack` (redacted).
- `user_id` comes only from the server-resolved learner. Browser reports leave it empty.

## 5. Related decisions

- [ADR-004](decisions/ADR-004-structured-error-taxonomy.md)
- [ADR-005](decisions/ADR-005-sensitive-data-redaction.md)
