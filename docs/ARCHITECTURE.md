# Architecture (Prodily)

**Code:** `apps/web/`
**Stack:** Next.js 16.4.6 App Router, React 19.3.1, TypeScript, Supabase PostgreSQL, Node.js 24

---

## 1. Summary

**Prodily** is a free, gamified product management learning app that runs on free tiers only. One Next.js app serves `prodily.app` (marketing and public pages) and `dashboard.prodily.app` (learner app). See [`ops/dashboard-subdomain-plan.md`](ops/dashboard-subdomain-plan.md). The admin console is a separate app (https://admin.prodily.app), see [`DEPLOYMENT.md`](DEPLOYMENT.md) section 2.0.

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js App Router | Server Components, Route Handlers, `proxy.ts` |
| Frontend | React, Tailwind CSS v4, design tokens | Light theme only |
| Content | Build-time compiler (`scripts/compiler/compile.ts`) | Markdown to static JSON in `content/dist/` |
| Diagrams | Mermaid, rendered to SVG at build time | No client JavaScript |
| Search | Compiler-built JSON index | `GET /api/search-index` (cached for an hour), scored by `components/search/SearchOverlay.tsx` |
| Database | Supabase PostgreSQL | See [`DATABASE.md`](DATABASE.md) |
| Auth | Supabase Auth and a custom cookie session bridge | Email verification is off. See [`AUTHENTICATION.md`](AUTHENTICATION.md) |
| Email | Brevo and Resend over raw `fetch` | Automatic fallback. See [`INTEGRATIONS.md`](INTEGRATIONS.md) |
| Scheduled jobs | Supabase `pg_cron` | See [`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md) |
| Blog | One AI-written post a day | See [`ops/daily-blog.md`](ops/daily-blog.md) |
| Tests | Vitest and Playwright | See [`TESTING.md`](TESTING.md) |

There is no AI grader.

---

## 2. Layout

```
apps/web/
├── app/
│   ├── (app)/          # signed-in learner pages
│   ├── (auth)/         # login, signup, reset-password, verified pages
│   ├── (marketing)/    # public pages, including blog, glossary, frameworks
│   ├── (portfolio)/    # public portfolio (p/[username])
│   ├── api/            # route handlers
│   ├── maintenance/
│   ├── onboarding/
│   └── verify/[certificateId]/
├── components/         # React components
├── config/             # capstone briefs, badges, frameworks
├── e2e/                # Playwright specs
├── emails/             # email templates
├── lib/                # services, database clients, rate limiting
├── theme/              # design tokens, see DESIGN_SYSTEM.md
├── types/database.ts   # Supabase types
└── proxy.ts            # host routing, auth, platform controls

content/
├── lessons/            # lesson source
├── blog/               # blog posts (JSON)
└── dist/               # compiler output

supabase/migrations/    # top level applies on merge to main; subfolders do not
scripts/compiler/       # content compiler
```

- There is no `app/profile/`. Profile and account pages are under `(app)/settings/`.
- `(app)/notifications/` only redirects. The notification UI is the header bell and drawer.

---

## 3. Server and Client Boundaries

1. **Server Components** are the default. Data is fetched on the server.
2. **Client Components** handle forms, animation, the notification drawer, search, flashcards and quizzes.
3. **Compiler scripts** run only at build time.
4. **The service-role client** (`SUPABASE_SERVICE_ROLE_KEY`) is server only. Never import it into client components.

---

## 4. Rules

- **Content isolation:** lesson text comes from `content/lessons/` and is never stored in PostgreSQL.
- **Append-only XP:** XP is written as rows in `xp_events`. A database trigger (`update_user_xp_and_level()`) updates `users.total_xp`.
- **Stable IDs:** user rows point at lessons by `lessonId`, never by slug.
- **Authorization:** mutation routes take the user from the session, never from the request body.
- **Types:** `types/database.ts` is the schema reference, re-exported by `lib/supabase.ts`.
- **Capstone editions:** `config/capstones-v2.ts` holds the current briefs. A submission records its edition in `capstone_submissions.brief_version`.
- **Fellow and verification:** PM Fellow and Automatic Portfolio Verification are separate. Rules are in [`PORTFOLIO.md`](PORTFOLIO.md).

---

## 5. Known Debt

- **Custom session bridge instead of `@supabase/ssr`:** sessions use `sb-access-token` and `sb-refresh-token` cookies, `proxy.ts` and `AuthStateListener.tsx`. See [`ISSUES_KNOWN.md`](ISSUES_KNOWN.md).
- **Email limits:** only the daily quota is enforced. Retry attempts are set per priority. See [`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md).
- **Cleanup is report-only by default:** `/api/cron/cleanup` deletes only when `RETENTION_DELETE_ENABLED=true` is set and the caller does not send `dryRun: true`. Rules are in `lib/retention/policy.ts`. See [`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md).
