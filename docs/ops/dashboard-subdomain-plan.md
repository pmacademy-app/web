# The two addresses: how it works and how to roll back

One Next.js app serves two addresses, live since 2026-11-29.

| Address | Serves |
| --- | --- |
| `prodily.app` | Landing and marketing pages, public lessons (`/lessons/*`), public portfolios (`/p/*`), certificate verification (`/verify/*`), sitemap, robots, llms.txt |
| `dashboard.prodily.app` | Dashboard, academy, progress, badges, capstones, review, leaderboard, settings, onboarding and the sign-in pages |
| both | Every `/api/*` route, `/maintenance`, static assets |

## How it works

- `lib/hosts.ts` holds the switch (`HOST_SPLIT_ENABLED`), the page ownership table (`pathOwner`) and the URL helpers (`appUrl`, `marketingUrl`, `appHref`, `marketingHref`).
- `lib/proxy/host-routing.ts`, called first in `proxy.ts`, moves each page to its address. On `dashboard.prodily.app`, `/` goes to `/dashboard`.
- Login cookies stay host-only. A learner signed in on `prodily.app` is carried over once through `/api/auth/handoff` (`lib/auth/session-handoff.ts`), with a sealed refresh token that lives 60 seconds.
- Never widen the session cookies to `.prodily.app`: browsers would hold two cookies with the same name.
- Only the readable `prodily_signed_in` hint is shared, so the main site can show "Go to dashboard".
- Emails and notification links use `appOrigin()`. Portfolio, verify and SEO URLs stay on the main site.
- The CSRF origin check and the consent check trust both addresses.
- `next.config.ts` sends `X-Robots-Tag: noindex, nofollow` on `dashboard.prodily.app`.

If something looks wrong, check the logs for `auth.handoff.invalid` and `auth.handoff.refresh_failed`.

## Rollback

1. Set `HOST_SPLIT_ENABLED = false` and push. Every page is served on `prodily.app` again and links become relative.
2. Set the Supabase Site URL and the admin console's `LEARNER_SITE_URL` back to `https://prodily.app`.

A learner who was moved signs in once more on `prodily.app`, because session cookies cannot be moved back.
