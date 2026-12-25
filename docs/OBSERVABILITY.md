# Observability (Prodily)

Code lives in `apps/web/`. All signals are free. The screens that show them are in the admin console.

## 1. Where to look

| Question | Source |
|---|---|
| What failed? | `system_errors` ([`ERROR_MONITORING.md`](ERROR_MONITORING.md)) |
| Is the queue stuck? | `email_queue` |
| Was an email sent? | `email_delivery_events`, `notification_events` |
| How much quota is used? | `email_provider_quota`, and `system_settings` for the optional-email counter. The provider dashboard counts every call, including direct auth mail |
| Did an admin change something? | `admin_audit_logs` |
| Are cron jobs running? | `cron_heartbeat:<job>` rows in `system_settings` |
| Is the app up? | `GET /api/health`, watched from outside ([`ops/uptime-check.md`](ops/uptime-check.md)) |
| Did signups stop, lessons fall, unsubscribes rise or the email reserve run low? | `lib/growth/health-alerts.ts`: in the owner's daily summary and the panel's bell |
| Suspicious sign-ins? | `security_event_counts` ([`SECURITY.md`](SECURITY.md) section 4c) |

## 2. Server errors outside `withRoute`

`apps/web/instrumentation.ts` (`onRequestError`) records errors from Server Components, Server Actions, route handlers and the proxy as one `system_errors` row (domain `api`, operation `next.<routeType>`).

- Stored: method, path without query string, route pattern, digest, error name, redacted message (first 500 characters) and request id.
- Never stored: bodies, query strings, cookies or headers.
- `redirect()` and `notFound()` are skipped.
- Match a learner's "Error ID" with `details.digest`.

## 3. Client crashes

`lib/monitoring/client-error-beacon.ts` sends reports from the error boundaries and from window errors to `POST /api/client-errors`.

- Anonymous. 10 reports per IP per minute, 300 for all callers per 10 minutes, body up to 2048 bytes, strict schema, at most 5 reports per page load.
- Stored as `warning` rows, which do not alert admins.

## 4. Route timing

`withRoute` writes one log line per API request: `route.timing` with `operation`, `method`, `status`, `ms`, `requestId`. Requests of 3000 ms or more log as `warn` with `slow: true`. `health.check` is not timed. These lines go to the Vercel logs only.

## 5. Related decisions

- [ADR-003](decisions/ADR-003-db-backed-configuration-control-plane.md)
- [ADR-004](decisions/ADR-004-structured-error-taxonomy.md)
