# Prodily Web Application (`apps/web`)

The Next.js 16 app for **Prodily**: marketing site (`prodily.app`) and learner app (`dashboard.prodily.app`). The admin console lives in a separate repository (https://admin.prodily.app).

---

## 1. Overview

- Next.js 16.4.6 App Router, React 19.3.1, Server Components and Route Handlers.
- Lessons are compiled at build time to static JSON.
- Supabase PostgreSQL holds user state.
- Design tokens in `theme/tokens.ts` and `lib/brand.ts`. Light theme only.

---

## 2. Directory Layout

```
apps/web/
├── app/
│   ├── (app)/              # academy, badges, capstones, dashboard, leaderboard,
│   │                       #   notifications (redirect), progress, review, settings
│   ├── (auth)/             # login, signup, reset-password, verified, email-verified
│   ├── (marketing)/        # landing, about, blog, contact, curriculum, faq, frameworks,
│   │                       #   glossary, lessons, privacy, reviews, terms, waitlist
│   ├── (portfolio)/p/      # public learner portfolio
│   ├── api/                # route handlers
│   ├── maintenance/        # maintenance page
│   ├── onboarding/         # post-signup flow
│   └── verify/             # certificate verification
├── blocks/                 # lesson block components
├── components/             # React components
├── config/                 # capstone briefs, badges, frameworks, content config
├── contexts/               # React contexts
├── e2e/                    # Playwright tests (a11y/, auth/, flows/)
├── emails/                 # React email templates
├── hooks/                  # client hooks
├── lib/                    # services and business logic (tests in __tests__/)
├── theme/tokens.ts         # design tokens
├── types/                  # types, including database.ts
└── proxy.ts                # host routing and auth
```

---

## 3. Commands

Run from `apps/web/`:

```bash
npm run dev                 # dev server at http://localhost:3000
npm run content:compile     # compile lessons and diagrams
npm run content:validate    # validate lessons only

npx vitest run lib/__tests__/<file>.test.ts   # one test file
npm run test:rls            # a focused script (see package.json for the others)
npx vitest                  # watch mode
npm run typecheck
npm run lint
npm run test:e2e            # Playwright

npm test                    # full suite (CI runs it, it tends to time out locally)
npm run build               # content build and Next.js build (same note)
npm run start               # start the built app
```

---

## 4. Environment Variables

Create `.env.local` from `.env.example`. Descriptions are in [`../../docs/DEPLOYMENT.md`](../../docs/DEPLOYMENT.md).

---

## 5. Documentation

- [`docs/INDEX.md`](../../docs/INDEX.md): reading map
- [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md): architecture
- [`docs/DATABASE.md`](../../docs/DATABASE.md): schema and migrations
- [`docs/TESTING.md`](../../docs/TESTING.md): tests and CI
- [`docs/AUTHENTICATION.md`](../../docs/AUTHENTICATION.md): auth and sessions
