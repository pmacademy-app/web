# Email Delivery (Prodily)

Code lives in `apps/web/`. An admin writes broadcasts, edits templates, sends test emails and retries failed rows in the admin console.

## 1. Paths

| Email | Sent by | Queued? |
|---|---|---|
| Signup verification, password reset, email change | Supabase hook, `/api/auth/send-email-hook` | No, direct |
| Contact form forward | `/api/contact` | No, direct |
| Welcome, achievements, capstone reviews, admin messages | `email_queue` | Yes |
| Broadcasts, daily reminders, weekly recaps, lifecycle emails, proof nudges | `email_queue` | Yes |

The queue is processed by `/api/cron/process-email-queue` ([`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md)).

## 2. Send Email hook

The Supabase Send Email hook is enabled and points to `https://prodily.app/api/auth/send-email-hook`.

- **Security:** only a Standard Webhooks HMAC signature over the raw body, with `SEND_EMAIL_HOOK_SECRET` ([`SECURITY.md`](SECURITY.md) section 3).
- **Templates:** `signup`, `magiclink`, `reauthentication` use `auth.verify_email`; `recovery` uses `auth.password_reset`; the three `email_change` types use `auth.email_change_verify`; `invite` uses `auth.welcome`.
- **Links:** they point to `/api/auth/callback`.

Email verification is off (owner decision).

## 3. Limits and lanes

The rules are in `lib/notifications/email-lanes.ts`.

| Lane | What | Providers and daily ceiling |
|---|---|---|
| Transactional | Auth, welcome, achievements, capstone reviews, admin messages | Resend first, up to 100. Then Brevo, up to 300 |
| Marketing | Broadcasts, reminders, recaps, lifecycle, proof nudges | Brevo only, up to 280. No fallback to Resend |

- Both lanes share one `email_provider_quota` counter per provider per UTC day. 20 Brevo sends a day stay free for transactional mail.
- Tune with `RESEND_DAILY_LIMIT`, `BREVO_DAILY_LIMIT`, `BREVO_TRANSACTIONAL_RESERVE`, `MARKETING_SENDS_PER_RUN` (default 6 per queue run) and `MARKETING_SEND_GAP_MS` (default 2000).
- Marketing over the cap waits until just after 00:00 UTC. If every provider is full, the item retries in an hour.
- Optional queued email also passes `increment_daily_email_quota()`. Its ceiling is `email_daily_send_limit`, never below the lanes' combined 400. The day is the UTC day; the key format lives only in `lib/notifications/daily-quota-key.ts`. Critical auth email skips this check.
- There is no hourly send limit on the queue. Direct sends have their own per-IP and per-group rate limits (`lib/email-governance.ts`).

## 4. Queue

States: `pending`, `processing`, `delivered`, or `retrying`, `dead_letter`, `suppressed`, `skipped`.

- **Attempts** depend on priority (`PRIORITY_MATRIX` in `lib/notifications/constants.ts`): 5 critical, 3 high and medium, 2 low, 1 bulk.
- **Backoff:** `2^attempt` times the retry delay setting (5 minutes by default).
- **Stuck rows** in `processing` for more than 15 minutes are reclaimed.
- **Dead letters** stay in `email_queue` with the error and provider attempts, and log a `queue.dead_letter` incident. Auth dead letters have their one-time links scrubbed. Retention is 90 days, deleted only when `RETENTION_DELETE_ENABLED=true`.
- **Suppressions:** hard bounces and spam complaints are added to `email_suppressions` by `/api/email/webhooks`.
- **Unsubscribe:** `/api/email/unsubscribe`.

## 5. Providers and failover

- `resolvePrimaryProvider()` (`lib/notifications/config.ts`) picks `PRIMARY_EMAIL_PROVIDER`, else Brevo, else Resend. Queued and governed sends follow the lanes instead.
- `sendEmailWithFailover()` retries once on the other provider when the failure allows it and that provider has a key.

| Failure | Statuses | What happens |
|---|---|---|
| failover | no response, 5xx, 402, 408, 429 | Try the other provider once |
| permanent | 400, 401, 403, 404, 422 | Do not fail over |
| retry | anything else | Retry later |

See [ADR-002](decisions/ADR-002-provider-failure-classification.md). There is no circuit breaker; if both providers fail, `email.failover_exhausted` is raised. `email_queue.provider` and `provider_attempts` record what happened.

Each provider sends from its own sender, `RESEND_FROM_EMAIL` and `BREVO_FROM_EMAIL`. In production both are `Team Prodily <hello@mail.prodily.app>`. Rollback value: `noreply@prodily.app`.

Delivery failures are recorded in `system_errors` with a masked recipient ([`ERROR_MONITORING.md`](ERROR_MONITORING.md)).

## 6. Founder and lifecycle mail: inbox rules

These rules keep founder mail in the primary inbox.

- `From` and `Reply-To` use the same verified domain. Never set `Reply-To` to free webmail.
- For founder messages, set `suppressListUnsubscribe: true` and `suppressMarketingTags: true`.
- Keep open and click tracking off.
- No hidden preheader text and no large button blocks. Use plain links.
- Always send a matching plain text version.
- Keep few links, with a plain footer link: `Manage Preferences · Unsubscribe` to `/settings?tab=notifications`.
