# dashboard.prodily.app: the learner app on its own address

Written 2026-11-29. **Live since 2026-11-29**: the switch is on. One Next.js app serves two addresses:

| Address | Serves |
| --- | --- |
| `prodily.app` | Landing and marketing pages, public lessons (`/lessons/*`), public portfolios (`/p/*`), certificate verification (`/verify/*`), sitemap, robots, llms.txt |
| `dashboard.prodily.app` | Dashboard, academy, progress, badges, capstones, review, leaderboard, settings, onboarding, and the sign-in pages |
| both | Every `/api/*` route (cron, admin console, mobile app and webhooks keep working unchanged), `/maintenance`, static assets |

## How it works

- `lib/hosts.ts` holds the switch (`HOST_SPLIT_ENABLED`, on since 2026-11-29), the page ownership table (`pathOwner`) and the URL helpers (`appUrl`, `marketingUrl`, `appHref`, `marketingHref`). With the switch off every helper returns the single site address and hrefs stay relative, so nothing changes.
- `lib/proxy/host-routing.ts`, called first in `proxy.ts`, moves each page to its address once the switch is on. On `dashboard.prodily.app`, `/` goes to `/dashboard`.
- Sessions: login cookies stay host-only. A learner signed in on `prodily.app` who opens an app page is carried over once through `/api/auth/handoff` (`lib/auth/session-handoff.ts`), which uses an AES-GCM sealed refresh token that lives 60 seconds and is retired on use by Supabase's refresh-token rotation. The old cookies on `prodily.app` are cleared on the same response. Nobody is signed out.
- We do not widen the session cookies to `.prodily.app`. Browsers that already hold the host-only cookie would then carry two cookies with the same name, and either one could be read.
- Only the readable `prodily_signed_in` hint is shared on `.prodily.app`, so the main site can show "Go to dashboard". On the main site the hint alone decides that button, because there is no session there to confirm against.
- Emails, auth email links, notification links and scheduled emails are built with `appOrigin()`. Portfolio, verify and SEO URLs stay on the main site.
- The CSRF origin check and the consent check trust both addresses, even before switch-over, so the dashboard address can be tested as soon as it is connected.
- `next.config.ts` sends `X-Robots-Tag: noindex, nofollow` for every response on `dashboard.prodily.app`.

## Steps

1. Code (done, switch off): helpers, routing, handoff, links, checks and tests. This ships to production with no behaviour change.
2. Owner, Part 1 of `dashboard-subdomain-setup.pdf`: DNS CNAME, Vercel domain, Supabase redirect URL, Turnstile hostname.
3. Test on the connected address with the switch still off: pages load on both addresses, and login works on the dashboard.
4. Switch-over: set `HOST_SPLIT_ENABLED = true`, run the full checks, push. Then the owner does Part 2 (Supabase Site URL, admin `LEARNER_SITE_URL`) and checks on a phone.
5. Watch the logs for `auth.handoff.invalid` and `auth.handoff.refresh_failed` in the first days.

## Rollback

Set `HOST_SPLIT_ENABLED = false` and push. Every page is served on `prodily.app` again and links go back to relative. A learner who was moved keeps a session on the dashboard address. Back on `prodily.app` they sign in once, because session cookies cannot be moved back across addresses. If Part 2 was done, set the Supabase Site URL and `LEARNER_SITE_URL` back to `https://prodily.app`.

## Left out on purpose

- SEO work for the new address, and the mobile app's server address. The mobile app keeps working because `/api/*` stays on both addresses.
- The email domain `mail.prodily.app` and the provider routing rules. These are planned separately.
