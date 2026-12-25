# External Services (Prodily)

Code lives in `apps/web/`. All services are on free tiers. Email has two providers, Brevo and Resend, called with plain `fetch` (no SDK). See [`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md).

| Service | Used for | Configuration |
|---|---|---|
| Supabase (Postgres, Auth, Storage) | Data, sign-in, avatars | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Supabase Send Email hook | Auth emails. Enabled, points to `https://prodily.app/api/auth/send-email-hook` | `SEND_EMAIL_HOOK_SECRET` |
| Brevo | Email | `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, `BREVO_WEBHOOK_SECRET` |
| Resend | Email | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET` |
| Cloudflare Turnstile | Bot check on signup and resend verification | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |
| Google sign-in | Optional, off by default | [`DEPLOYMENT.md`](DEPLOYMENT.md) section 5 |
| Google Analytics 4 | Page and event analytics | `NEXT_PUBLIC_GA_MEASUREMENT_ID` |
| Vercel Analytics and Speed Insights | Traffic and performance | Automatic on Vercel |
| Vercel | Hosting | [`DEPLOYMENT.md`](DEPLOYMENT.md) |
| GitHub Actions | CI, daily blog, database backup, manual cron runs | `.github/workflows/` |
| Admin console (separate repository) | Calls the cron routes and `/api/internal/revalidate` | `CRON_SECRET`, `INTERNAL_REVALIDATE_SECRET`, `ADMIN_SITE_URL` |

In tests and local runs without provider keys, email sends are simulated and the rate limiter falls back to memory.
