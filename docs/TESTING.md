# Testing (Prodily)

**Code:** `apps/web/`
**Runners:** Vitest (unit, integration, component) and Playwright (browser)

---

## 1. Test Layers

| Layer | Command (from `apps/web/`) | Location |
|---|---|---|
| Unit and integration | `npx vitest run <file>` or `npm test` | `lib/__tests__/`, `components/__tests__/` |
| Types | `npm run typecheck` | |
| Lint | `npm run lint` | |
| Production build | `npm run build` | |
| Browser | `npm run test:e2e` | `e2e/` |
| Database (pgTAP) | runs in CI | `supabase/tests/*.test.sql` |

---

## 2. Commands

```bash
# From apps/web/
npx vitest run lib/__tests__/<file>.test.ts   # one file (preferred locally)
npm run test:rls                              # a focused script, see package.json for the other test:* scripts
npm run test:a11y                             # axe checks on components
npm run typecheck
npm run lint
npm test                                      # full suite
npm run build
npm run test:e2e
```

The full suite and the build tend to time out on a local machine. Leave them to CI.

---

## 3. Where to Look

Test files are named after what they cover. A few starting points in `lib/__tests__/`:

- Learning: `xp`, `streaks`, `srs`, `skillRadar`, `badges`, `certificates`, `curriculum-integrity`, `curriculum-prerequisite-access`
- Capstones: `capstones`, `capstone-briefs`, `capstone-integrity`, `capstone-submit-flow`
- Portfolio and SEO: `portfolio`, `portfolio-verification`, `seo-canonicals`, `seo-structured-data`, `blog`
- Auth and security: `middleware-auth`, `auth-errors`, `b5-abuse-controls`, `rls`
- Email and notifications: `email-hook-reliability`, `notification-queue-integrity`, `in-app-notifications`

---

## 4. CI

`.github/workflows/ci.yml` runs on pull requests to `main` and pushes to `main`. A push that changes only Markdown or `docs/` is skipped.

The `build-and-validate` job runs, in order:

1. Dependency audit gate (`scripts/ci/audit-gate.ts`) and gitleaks secret scan.
2. Content build (`npm run content:build`).
3. Lint and type check.
4. Vitest suite (`npm run test`), which includes the accessibility gate.
5. Brand check: no hardcoded brand URL, legacy title suffix, base64 SVG in `public/` or brand hex outside `theme/tokens.ts`.
6. Next.js production build.
7. Database replay, only when the change touches `supabase/`, `scripts/ci/`, `types/database.ts` or `ci.yml` (and on manual runs): `supabase start`, `supabase db reset`, held migrations, grant allowlist, pgTAP and database types drift.

On `main`, two more jobs follow: `deploy-supabase` applies the top-level migrations, then `deploy-vercel` deploys production.

Playwright does not run in CI.

---

## 5. Database Tests (pgTAP)

The files in `supabase/tests/*.test.sql` check RPC grants, row level security and quiz XP against a real local Postgres.

### Add a test
1. Create `supabase/tests/<area>.test.sql`.
2. Wrap it in a transaction that rolls back:
   ```sql
   BEGIN;
   CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
   SELECT extensions.plan(1);
   SELECT extensions.ok(true, 'assertion');
   SELECT * FROM extensions.finish();
   ROLLBACK;
   ```
3. To test as a learner:
   ```sql
   SET LOCAL ROLE authenticated;
   SELECT set_config('request.jwt.claims', json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);
   -- assertions
   RESET ROLE;
   ```
4. Use made-up IDs and `example.com` addresses, never real user data.

### Held migrations
If a new file in `supabase/migrations/pending-approval/` needs no Vault secrets or `pg_cron`, add its name to `supabase/tests/held-migrations.txt`. `scripts/ci/apply-held-migrations.sh` applies it in CI.

### Grant allowlist
If a migration grants anything on schema `public` to `anon` or `authenticated`, record it with its reason in `supabase/tests/grant_allowlist.sql`. CI fails on any grant that is not listed.

---

## 6. Browser Tests

Specs in `apps/web/e2e/`:

- `a11y/`: axe checks (WCAG 2.1 AA) on public pages and signed-in pages, plus the skip link.
- `auth/`: login, password reset, protected routes.
- `flows/`: signup to XP, session lifecycle.
- `prod09-lesson-signup.spec.ts`: signup from a public lesson.

`playwright.config.ts` starts the built app with `npm run start`, so run `npm run build` first. Specs that need an account skip themselves without `E2E_USER_EMAIL` and `E2E_USER_PASSWORD`. Specs that write data also need `E2E_ALLOW_WRITES=true`. `e2e/support/env.ts` refuses to run against production.

```bash
npm run test:e2e -- e2e/a11y/
```
