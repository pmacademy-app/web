# Prodily Developer Handbook

The developer guide for the **Prodily** repository: local setup, architecture rules, testing and deployment.

Built by [Aditya Gangwani](https://adityagangwani.me)


---

## 1. Project Overview

**Prodily** is a free, gamified learning platform for product managers: **90 lessons** in **9 modules**, quizzes, spaced repetition (SM-2) flashcards, capstone projects, certificates, public learner portfolios, a glossary, framework pages and a daily blog.

The app is served on two addresses, from one Next.js app:

- `prodily.app`: marketing and public pages
- `dashboard.prodily.app`: the learner app and sign-in pages

See [`docs/ops/dashboard-subdomain-plan.md`](docs/ops/dashboard-subdomain-plan.md).

### Brand
- **Colours**: primary `#1F6B4E`, background `#FBFAF6`, foreground `#171A17`, accent `#D98B24`, defined in `apps/web/theme/tokens.ts` and re-exported by `apps/web/lib/brand.ts`. CI fails if these hex values are hardcoded elsewhere.
- **Logo**: `apps/web/components/brand/BrandLogo.tsx`.

### Core Rules
- **Free tiers only**: Vercel (hosting), Supabase (PostgreSQL and Auth), Brevo and Resend (email).
- **Static lesson content**: lessons are Markdown files in `content/lessons/`, compiled to JSON in `content/dist/`. **Lesson text is never stored in PostgreSQL.**
- **Database holds user state only**: progress, XP, streaks, badges, certificates, queues and logs. Rows point at lessons by stable `lessonId`, never by slug.

---

## 2. Repository Structure

```
prodily-monorepo/
├── apps/web/                # Next.js 16 web app
│   ├── app/                 # App Router
│   │   ├── (app)/           # Signed-in learner pages
│   │   ├── (auth)/          # Login, signup, reset-password, verified pages
│   │   ├── (marketing)/     # Landing, lessons, blog, glossary, frameworks, legal
│   │   ├── (portfolio)/     # Public portfolio (p/[username])
│   │   ├── api/             # Route handlers
│   │   └── verify/          # Public certificate verification
│   ├── blocks/              # Lesson block components
│   ├── components/          # React components
│   ├── config/              # Capstone briefs, badges, frameworks, content config
│   ├── e2e/                 # Playwright tests
│   ├── emails/              # React email templates
│   ├── lib/                 # Services and business logic (tests in lib/__tests__/)
│   ├── theme/               # Design tokens
│   ├── types/               # TypeScript types, including database.ts
│   └── proxy.ts             # Request interceptor: host routing and auth
├── content/
│   ├── lessons/             # Lesson source (lesson-001.md to lesson-090.md)
│   ├── blog/                # One JSON file per blog post
│   └── dist/                # Compiled lesson JSON and search index
├── docs/                    # Documentation (start at docs/INDEX.md)
├── scripts/                 # Content compiler, blog writer, brand and CI scripts
└── supabase/migrations/     # SQL migrations. Top level auto-applies on merge to main;
                             # rollback/, validation/ and pending-approval/ do not
```

---

## 3. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js App Router | 16.4.6 |
| Language | TypeScript 5 | Strict mode |
| UI | React 19.3.1, Tailwind CSS v4 | Design tokens, light theme only |
| Runtime | Node.js 24 | |
| Validation | zod 4 | |
| Database | Supabase PostgreSQL | Supabase JS 2.119 |
| Auth | Supabase Auth | Custom cookie session bridge. Email verification is off |
| Email | Brevo and Resend | Raw `fetch`, automatic fallback |
| Search | Compiler-built JSON index | Served by `/api/search-index`, scored in the browser |
| Tests | Vitest 5, Playwright | |
| Hosting | Vercel | Project root is `apps/web/` |

---

## 4. Environment Variables

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in. The main values:

```env
# Public (client and server)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your-turnstile-site-key

# Server only
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
TURNSTILE_SECRET_KEY=your-turnstile-secret
PRIMARY_EMAIL_PROVIDER=brevo
BREVO_API_KEY=your-brevo-api-key
RESEND_API_KEY=re_your_api_key
SEND_EMAIL_HOOK_SECRET=your_auth_hook_secret
CRON_SECRET=your_cron_secret_token
```

> [!CAUTION]
> Server-only values must never be used in client components or committed to version control.

The full list is in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## 5. Admin Console

The admin console is not in this repository. It is a separate app (`prodily-admin`) at https://admin.prodily.app. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) section 2.0 for how the two apps connect.

---

## 6. Local Setup

```bash
npm ci --prefix apps/web                        # install (the root package.json only proxies scripts)
cp apps/web/.env.example apps/web/.env.local    # then fill in the values
cd apps/web
npm run content:compile                         # build lesson JSON and diagrams
npm run dev                                     # http://localhost:3000
```

---

## 7. Content Pipeline

`scripts/compiler/compile.ts` turns each lesson into JSON, renders Mermaid diagrams to inline SVG at build time, validates the lessons and builds the search index. See [`docs/CONTENT_SYSTEM.md`](docs/CONTENT_SYSTEM.md).

---

## 8. Testing

Run from `apps/web/`:

```bash
npx vitest run lib/__tests__/<file>.test.ts     # one test file (preferred locally)
npm run typecheck
npm run lint
npm run test:e2e                                # Playwright
npm test                                        # full suite, CI runs it
npm run build                                   # production build, CI runs it
```

The full suite and the build tend to time out on a local machine. See [`docs/TESTING.md`](docs/TESTING.md).

---

## 9. CI and Scheduled Jobs

GitHub Actions workflows:

- `ci.yml`: the `build-and-validate` check, then (on `main`) the Supabase migration deploy and the Vercel production deploy.
- `daily-blog.yml`: writes the daily blog post ([`docs/ops/daily-blog.md`](docs/ops/daily-blog.md)).
- `db-backup.yml`: nightly database backup.
- `dependabot-auto-merge.yml`: merges eligible Dependabot pull requests.
- `notification-scheduler.yml`: manual runs only.

The email and cleanup jobs are scheduled by Supabase `pg_cron`. See [`docs/CRON_AND_SCHEDULING.md`](docs/CRON_AND_SCHEDULING.md).

---

## 10. Documentation

| Document | Purpose |
|---|---|
| [`docs/INDEX.md`](docs/INDEX.md) | Reading map |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Architecture and rules |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Schema and migrations |
| [`docs/TESTING.md`](docs/TESTING.md) | Tests and CI checks |
| [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md) | Auth flows and sessions |
| [`docs/EMAIL_SYSTEM.md`](docs/EMAIL_SYSTEM.md) | Email hook, queue and providers |
| [`docs/CRON_AND_SCHEDULING.md`](docs/CRON_AND_SCHEDULING.md) | Scheduled jobs |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Hosting and environment variables |
| [`docs/LEADERBOARD.md`](docs/LEADERBOARD.md) | Leaderboard, cohorts, friends |
| [`docs/PORTFOLIO.md`](docs/PORTFOLIO.md) | Portfolios, verification, certificates |
| [`docs/USER_SYSTEM.md`](docs/USER_SYSTEM.md) | Accounts and referrals |
| [`docs/ISSUES_KNOWN.md`](docs/ISSUES_KNOWN.md) | Open issues |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Remaining work |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | Release history |
